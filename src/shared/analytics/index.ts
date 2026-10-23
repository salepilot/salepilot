export interface Analytics {
  track(event: string, props?: Record<string, unknown>): void;
  identify(id: string): void;
}

const isSensitive = (key: string): boolean => {
  const sensitiveKeys = ['email', 'password', 'phone', 'name', 'address', 'token', 'message', 'text'];
  return sensitiveKeys.some(k => key.toLowerCase().includes(k));
};

const sanitize = (props: Record<string, unknown>): Record<string, unknown> => {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!isSensitive(key)) {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

export const analytics: Analytics = {
  track: (event, props = {}) => {
    // Adapter no-op for now. Sanitizes props.
    console.debug(`[Analytics] Track ${event}`, sanitize(props));
  },
  identify: (id) => {
    // No-op.
    console.debug(`[Analytics] Identify ${id}`);
  }
};
