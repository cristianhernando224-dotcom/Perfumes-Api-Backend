import multer from "multer";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const carpetaFotos = fileURLToPath(
    new URL("../uploads/perfumes/", import.meta.url)
);

const subir = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 4096 }
}).single("foto");

export function recibirFoto(req, res, next) {
    if (!req.is("multipart/form-data")) {
        return next();
    }

    subir(req, res, (error) => {
        if (error) {
            const mensaje = error.code === "LIMIT_FILE_SIZE"
                ? "La foto debe pesar máximo 5 MB."
                : "Selecciona una sola foto e inténtalo de nuevo.";

            return res.status(400).json({ errores: { imagen: mensaje } });
        }

        for (const campo of ["precio", "stock"]) {
            const valor = req.body[campo];
            req.body[campo] = typeof valor === "string" && valor.trim() !== ""
                ? Number(valor)
                : null;
        }

        return next();
    });
}

export async function prepararFoto(archivo) {
    const imagen = sharp(archivo.buffer, { limitInputPixels: 25_000_000 });
    const { format } = await imagen.metadata();

    if (!["jpeg", "png", "webp"].includes(format)) {
        throw new Error("Formato de imagen no admitido.");
    }

    return imagen
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
}

export async function guardarFoto(contenido) {
    const nombre = `${randomUUID()}.webp`;
    const archivo = `${carpetaFotos}${nombre}`;

    await mkdir(carpetaFotos, { recursive: true });
    await writeFile(archivo, contenido, { flag: "wx" });

    return {
        archivo,
        ruta: `/uploads/perfumes/${nombre}`
    };
}

export async function quitarFoto(archivo) {
    await unlink(archivo);
}