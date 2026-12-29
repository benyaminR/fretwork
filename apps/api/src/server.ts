import { buildApp } from "./app";
import { openDatabase } from "./database/database";
import { environment } from "./environment";

const app = buildApp({ database: openDatabase(environment.databaseFile), logger: true });
await app.listen({ port: environment.port, host: "0.0.0.0" });
