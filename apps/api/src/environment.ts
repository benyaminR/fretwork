// The backend's settings, read once from the environment.
export const environment = {
  port: Number(process.env.PORT ?? 3000),
  databaseFile: process.env.DATABASE_FILE ?? "fretwork.db",
};
