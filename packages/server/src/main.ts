import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { log } from "./log.ts";

const config = readConfig(process.env);
await createApp(config).listen(config.PORT);
log.info("server started", { port: config.PORT, monitor: config.ADMIN_PASSWORD !== undefined });
