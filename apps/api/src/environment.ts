// The backend's settings, read once from the environment. An empty value counts as missing.
export function readEnvironment(variables: NodeJS.ProcessEnv) {
  return {
    port: Number(variables.PORT || 3000),
    databaseFile: variables.DATABASE_FILE || "fretwork.db",
  };
}

export const environment = readEnvironment(process.env);
