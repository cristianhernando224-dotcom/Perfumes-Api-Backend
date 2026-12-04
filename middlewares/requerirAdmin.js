import { db } from "../db.js";

export async function requerirAdmin(req, res, next) {
    try {
        const [usuarios] = await db.execute(
            "SELECT rol FROM usuarios WHERE id = ?",
            [req.usuarioId]
        );

        if (usuarios[0]?.rol !== "admin") {
            return res.status(403).json({
                error: "Solo un administrador puede modificar el catálogo"
            });
        }

        return next();
    } catch (error) {
        console.error("Error al consultar el rol:", error.code ?? error.name);
        return res.status(500).json({
            error: "No se pudo comprobar el permiso"
        });
    }
}