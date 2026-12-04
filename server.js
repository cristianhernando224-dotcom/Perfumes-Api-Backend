import express from "express";
import cors from "cors";
import { db } from "./db.js";
import rutasPerfumes from "./routes/perfumes.js";
import rutasAuth from "./routes/auth.js";
import { carpetaFotos } from "./middlewares/imagenPerfume.js";

const app = express();
const puerto = Number(process.env.PORT || 3000);

app.use(cors({ origin: process.env.FRONTEND_URL }));
app.use(express.json());
app.use("/uploads/perfumes", express.static(carpetaFotos));
app.use("/auth", rutasAuth);
app.use("/perfumes", rutasPerfumes);

try {
    await db.query("SELECT 1");
    app.listen(puerto, "127.0.0.1", () => {
        console.log(`API de Esencia en http://127.0.0.1:${puerto}`);
    });
} catch (error) {
    console.error("No se pudo conectar a MySQL:", error.message);
    await db.end();
    process.exitCode = 1;
}