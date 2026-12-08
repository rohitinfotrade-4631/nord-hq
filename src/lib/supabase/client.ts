'use client';

type Filter = { col: string; op: 'eq' | 'not_is_null'; val?: unknown };
type Order = { col: string; ascending: boolean };

class QueryBuilder implements PromiseLike<{ data: any; error: any }> {
  private table: string;
  private action: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private filters: Filter[] = [];
  private orders: Order[] = [];
  private limitVal?: number;
  private singleVal = false;
  private payload?: Record<string, unknown>;

  constructor(table: string) {
    this.table = table;
  }

  select(_cols?: string) {
    if (this.action === 'select') this.action = 'select';
    return this;
  }

  insert(payload: Record<string, unknown>) {
    // Avoid duplicate documents row when file was already uploaded via /api/upload
    if (
      this.table === 'documents' &&
      typeof payload.file_url === 'string' &&
      payload.file_url.startsWith('/api/files/')
    ) {
      const fileId = payload.file_url.replace('/api/files/', '');
      this.action = 'update';
      this.filters.push({ col: 'id', op: 'eq', val: fileId });
      this.payload = {
        client_id: payload.client_id ?? null,
        project_id: payload.project_id ?? null,
      };
      return this;
    }
    this.action = 'insert';
    this.payload = payload;
    return this;
  }

  update(payload: Record<string, unknown>) {
    this.action = 'update';
    this.payload = payload;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push({ col, op: 'eq', val });
    return this;
  }

  not(col: string, op: string, val: unknown) {
    if (op === 'is' && val === null) {
      this.filters.push({ col, op: 'not_is_null' });
    }
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, ascending: opts?.ascending ?? true });
    return this;
  }

  limit(n: number) {
    this.limitVal = n;
    return this;
  }

  single() {
    this.singleVal = true;
    return this;
  }

  private async execute(): Promise<{ data: any; error: any }> {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table: this.table,
          action: this.action,
          filters: this.filters,
          orders: this.orders,
          limit: this.limitVal,
          single: this.singleVal,
          payload: this.payload,
        }),
      });
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        if (!res.ok && !json.error) {
          return { data: null, error: { message: `Request failed (${res.status})` } };
        }
        return json;
      } catch {
        return { data: null, error: { message: text || `Request failed (${res.status})` } };
      }
    } catch (err) {
      return { data: null, error: { message: String(err) } };
    }
  }

  then<TResult1 = { data: any; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export function isSupabaseConfigured() {
  return true;
}

export function createClient() {
  const uploadedUrlMap = new Map<string, string>();

  return {
    from(table: string) {
      return new QueryBuilder(table);
    },
    auth: {
      async getUser() {
        try {
          const res = await fetch('/api/auth/me');
          const json = await res.json();
          return { data: { user: json.user || null }, error: null };
        } catch {
          return { data: { user: null }, error: null };
        }
      },
      async signOut() {
        await fetch('/api/auth/logout', { method: 'POST' });
        return { error: null };
      },
      async updateUser({ password }: { password: string }) {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const json = await res.json();
        return { error: res.ok ? null : new Error(json.error || 'Failed') };
      },
      async resetPasswordForEmail(_email: string, _opts?: unknown) {
        return { error: null };
      },
    },
    storage: {
      from(_bucket: string) {
        return {
          async upload(path: string, file: File) {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('path', path);
            const res = await fetch('/api/upload', { method: 'POST', body: fd });
            const json = await res.json();
            if (!res.ok) return { error: new Error(json.error || 'Upload failed') };
            uploadedUrlMap.set(path, json.url);
            return { error: null };
          },
          async createSignedUrl(path: string, _ttl: number) {
            return { data: { signedUrl: uploadedUrlMap.get(path) || path } };
          },
          async remove(_paths: string[]) {
            return { error: null };
          },
        };
      },
    },
    channel(_name: string) {
      let timer: ReturnType<typeof setInterval> | null = null;
      let lastSeenIds = new Set<string>();
      const listeners: Array<(payload: any) => void> = [];

      return {
        on(_type: string, _filter: any, cb: (payload: any) => void) {
          listeners.push(cb);
          return this;
        },
        subscribe() {
          timer = setInterval(async () => {
            try {
              const res = await fetch('/api/db', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  table: 'chat_messages',
                  action: 'select',
                  orders: [{ col: 'created_at', ascending: true }],
                }),
              });
              const { data } = await res.json();
              if (!Array.isArray(data)) return;
              if (lastSeenIds.size === 0) {
                lastSeenIds = new Set(data.map((m: any) => m.id));
                return;
              }
              for (const row of data) {
                if (!lastSeenIds.has(row.id)) {
                  lastSeenIds.add(row.id);
                  listeners.forEach((cb) => cb({ eventType: 'INSERT', new: row }));
                }
              }
            } catch {
              // ignore polling error
            }
          }, 3000);
          return this;
        },
        _stop() {
          if (timer) clearInterval(timer);
        },
      };
    },
    removeChannel(ch: any) {
      if (ch && typeof ch._stop === 'function') ch._stop();
    },
  };
}
