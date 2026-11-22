export const CP_USER_STATUSES = ['active', 'invited', 'suspended'] as const;
export type CpUserStatus = (typeof CP_USER_STATUSES)[number];
