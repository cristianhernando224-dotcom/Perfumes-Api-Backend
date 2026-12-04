import jwt from "jsonwebtoken";

export function verificarToken(req, res, next) {
    const autorizacion = req.get("Authorization") ?? "";
    const credencial = /^Bearer\s+(\S+)$/i.exec(autorizacion.trim());

    if (!credencial) {
        return res.status(401).json({ error: "Envía un token Bearer" });
    }

    let datos;

    try {
        datos = jwt.verify(credencial[1], process.env.JWT_SECRET, {
            algorithms: ["HS256"]
        });
    } catch {
        return res.status(401).json({ error: "El token es inválido o expiró" });
    }

    if (typeof datos?.sub !== "string" || !/^[1-9]\d*$/.test(datos.sub)) {
        return res.status(401).json({ error: "El token no identifica a un usuario" });
    }

    req.usuarioId = datos.sub;
    return next();
}