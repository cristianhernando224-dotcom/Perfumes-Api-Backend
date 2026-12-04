import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { verificarToken } from "../middlewares/verificarToken.js";
import { requerirAdmin } from "../middlewares/requerirAdmin.js";

const router = Router();

function validarCredenciales(email, password) {
    const errores = {};

    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errores.email = "Escribe un correo válido de hasta 120 caracteres";
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
        errores.password = "Usa al menos 8 caracteres y máximo 72 bytes";
    }

    return errores;
}

router.post("/register", async (req, res) => {
    const datos = req.body ?? {};
    const nombre = typeof datos.nombre === "string" ? datos.nombre.trim() : "";
    const email = typeof datos.email === "string" ? datos.email.trim().toLowerCase() : "";
    const password = typeof datos.password === "string" ? datos.password : "";

    const errores = validarCredenciales(email, password);

    if (!nombre || nombre.length > 80) {
        errores.nombre = "Escribe un nombre de 1 a 80 caracteres";
    }

    if (Object.keys(errores).length > 0) {
        return res.status(400).json({ errores });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 12);

        const [resultado] = await db.execute(
            "INSERT INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)",
            [nombre, email, passwordHash]
        );

        return res.status(201).json({
            id: resultado.insertId,
            nombre,
            email
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(400).json({
                errores: { email: "Ese correo ya está registrado" }
            });
        }

        console.error("Error al registrar usuario:", error.code ?? error.name);
        return res.status(500).json({ error: "No se pudo registrar el usuario" });
    }
});

router.post("/login", async (req, res) => {
    const datos = req.body ?? {};
    const email = typeof datos.email === "string" ? datos.email.trim().toLowerCase() : "";
    const password = typeof datos.password === "string" ? datos.password : "";

    const errores = validarCredenciales(email, password);

    if (Object.keys(errores).length > 0) {
        return res.status(400).json({ errores });
    }

    try {
        const [usuarios] = await db.execute(
            "SELECT id, password_hash FROM usuarios WHERE email = ? LIMIT 1",
            [email]
        );

        const usuario = usuarios[0];

        if (!usuario || !(await bcrypt.compare(password, usuario.password_hash))) {
            return res.status(401).json({ error: "Correo o contraseña incorrectos" });
        }

        const token = jwt.sign(
            { sub: String(usuario.id) },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: "1h" }
        );

        return res.status(200).json({ token });
    } catch (error) {
        console.error("Error al iniciar sesión:", error.code ?? error.name);
        return res.status(500).json({ error: "No se pudo iniciar sesión" });
    }
});

router.get("/perfil", verificarToken, async (req, res) => {
    try {
        const [usuarios] = await db.execute(
            "SELECT nombre, rol FROM usuarios WHERE id = ?",
            [req.usuarioId]
        );

        const usuario = usuarios[0];

        if (!usuario) {
            return res.status(401).json({
                error: "La cuenta de esta sesión ya no existe."
            });
        }

        return res.json(usuario);
    } catch (error) {
        console.error("Error al consultar perfil:", error.code ?? error.name);
        return res.status(500).json({
            error: "No se pudo consultar tu perfil."
        });
    }
});



export default router;