/** create-admin.mjs의 타입입니다. 테스트가 앱의 해시와 맞는지 확인할 때 씁니다. */
export declare function hashAdminPassword(
  password: string,
  pepper: { id: string; value: string },
): string;

export declare function buildCreateAdminSql(input: {
  email: string;
  now?: number;
  passwordHash: string;
  userId?: string;
}): string;
