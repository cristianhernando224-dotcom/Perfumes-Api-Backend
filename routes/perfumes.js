import { Router } from "express";
import { db } from "../db.js";
import { verificarToken } from "../middlewares/verificarToken.js";
import { requerirAdmin } from "../middlewares/requerirAdmin.js";
import {recibirFoto,prepararFoto,guardarFoto,quitarFoto} from "../middlewares/imagenPerfume.js";

const router = Router();

function validarPerfume(datos, parcial = false) {
    const errores = {};
    const valores = {};

    if (typeof datos !== "object" || datos === null || Array.isArray(datos)) {
        return { errores: { cuerpo: "Envía un objeto JSON" }, valores };
    }

    const revisar = (campo) => !parcial || Object.hasOwn(datos, campo);

    if (revisar("nombre")) {
        const nombre = typeof datos.nombre === "string" ? datos.nombre.trim() : "";

        if (!nombre || nombre.length > 100) {
            errores.nombre = "Escribe un nombre de 1 a 100 caracteres";
        } else {
            valores.nombre = nombre;
        }
    }

    if (revisar("marca")) {
        const marca = typeof datos.marca === "string" ? datos.marca.trim() : "";

        if (!marca || marca.length > 80) {
            errores.marca = "Escribe una marca de 1 a 80 caracteres";
        } else {
            valores.marca = marca;
        }
    }

    if (revisar("precio")) {
        const { precio } = datos;

        if (
            typeof precio !== "number" ||
            precio <= 0 ||
            !/^\d{1,10}(\.\d{1,2})?$/.test(String(precio))
        ) {
            errores.precio = "Escribe un precio positivo con hasta 2 decimales y 10 dígitos enteros";
        } else {
            valores.precio = precio;
        }
    }

    if (revisar("stock")) {
        const { stock } = datos;

        if (!Number.isInteger(stock) || stock < 0 || stock > 4294967295) {
            errores.stock = "Escribe un número entero entre 0 y 4294967295";
        } else {
            valores.stock = stock;
        }
    }

    if (revisar("imagen")) {
        const imagen = datos.imagen === "" ? null : (datos.imagen ?? null);

        if (imagen !== null && (typeof imagen !== "string" || imagen.length > 500)) {
            errores.imagen = "Escribe una ruta o URL de hasta 500 caracteres";
        } else {
            valores.imagen = imagen;
        }
    }

    if (parcial && Object.keys(valores).length === 0 && Object.keys(errores).length === 0) {
        errores.cuerpo = "Envía al menos un campo editable";
    }

    return { errores, valores };
}

router.get("/", async (req, res) => {
    try {
        const [perfumes] = await db.query(`
            SELECT id, nombre, marca, precio, stock, imagen
            FROM perfumes
            ORDER BY id
        `);

        return res.status(200).json(perfumes);
    } catch (error) {
        console.error("Error al consultar perfumes:", error.message);
        return res.status(500).json({ error: "No se pudieron consultar los perfumes" });
    }
});

router.get("/juan", (_req, res) => {
    return res.status(200).json({ mensaje: "Hola, Juan" });
});

router.get("/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!/^[1-9]\d*$/.test(req.params.id) || id > 4294967295) {
        return res.status(400).json({
            errores: { id: "Escribe un ID entero positivo válido" }
        });
    }

    try {
        const [perfumes] = await db.execute(
            `SELECT id, nombre, marca, precio, stock, imagen
             FROM perfumes
             WHERE id = ?`,
            [id]
        );

        if (perfumes.length === 0) {
            return res.status(404).json({ error: "Perfume no encontrado" });
        }

        return res.status(200).json(perfumes[0]);
    } catch (error) {
        console.error("Error al consultar el perfume:", error.message);
        return res.status(500).json({ error: "No se pudo consultar el perfume" });
    }
});



router.post("/", verificarToken, requerirAdmin, recibirFoto, async (req, res) => {
    const { errores, valores } = validarPerfume(req.body ?? {});

    if (Object.keys(errores).length > 0) {
        return res.status(400).json({ errores });
    }

    let contenidoFoto;

    if (req.file) {
        try {
            contenidoFoto = await prepararFoto(req.file);
        } catch {
            return res.status(400).json({
                errores: { imagen: "Selecciona una imagen JPG, PNG o WebP válida." }
            });
        }
    }

    const { nombre, marca, precio, stock } = valores;
    let fotoGuardada;
    let id;

    try {
        if (contenidoFoto) {
            fotoGuardada = await guardarFoto(contenidoFoto);
        }

        const [resultado] = await db.execute(
            `INSERT INTO perfumes (nombre, marca, precio, stock, imagen)
             VALUES (?, ?, ?, ?, ?)`,
            [nombre, marca, precio, stock, fotoGuardada?.ruta ?? valores.imagen]
        );

        id = resultado.insertId;
    } catch (error) {
        if (fotoGuardada) {
            await quitarFoto(fotoGuardada.archivo).catch((errorArchivo) => {
                console.error("Error al retirar la foto:", errorArchivo.code);
            });
        }

        console.error("Error al crear perfume:", error.code ?? error.name);
        return res.status(500).json({ error: "No se pudo crear el perfume." });
    }

    return res.status(201).json({id,nombre,marca,precio,stock,imagen: fotoGuardada?.ruta ?? valores.imagen
    });
});

async function actualizarPerfume(req, res) {
    const id = Number(req.params.id);

    if (!/^[1-9]\d*$/.test(req.params.id) || id > 4294967295) {
        return res.status(400).json({
            errores: { id: "Escribe un ID entero positivo válido" }
        });
    }

    const parcial = req.method === "PATCH";
    const { errores, valores } = validarPerfume(req.body ?? {}, parcial);

    if (Object.keys(errores).length > 0) {
        return res.status(400).json({ errores });
    }

    const campos = Object.keys(valores);
    const cambios = campos.map((campo) => `${campo} = ?`).join(", ");
    const parametros = campos.map((campo) => valores[campo]);
    parametros.push(id);

    try {
        const [resultado] = await db.execute(
            `UPDATE perfumes SET ${cambios} WHERE id = ?`,
            parametros
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Perfume no encontrado" });
        }

        return res.status(200).json({
            mensaje: "Perfume actualizado",
            id
        });
    } catch (error) {
        console.error("Error al actualizar perfume:", error.code ?? error.name);
        return res.status(500).json({ error: "No se pudo actualizar el perfume" });
    }
}

async function editarPerfumeConFoto(req, res, next) {
    if (!req.is("multipart/form-data")) {
        return next();
    }

    const id = Number(req.params.id);

    if (!/^[1-9]\d*$/.test(req.params.id) || id > 4294967295) {
        return res.status(400).json({
            errores: { id: "Escribe un ID entero positivo válido" }
        });
    }

    const { errores, valores } = validarPerfume(req.body ?? {});

    if (Object.keys(errores).length > 0) {
        return res.status(400).json({ errores });
    }

    let contenidoFoto;

    if (req.file) {
        try {
            contenidoFoto = await prepararFoto(req.file);
        } catch {
            return res.status(400).json({
                errores: { imagen: "Selecciona una imagen JPG, PNG o WebP válida." }
            });
        }
    }

    let fotoGuardada;
    let resultado;

    try {
        if (contenidoFoto) {
            fotoGuardada = await guardarFoto(contenidoFoto);
        }

        const { nombre, marca, precio, stock } = valores;

        [resultado] = await db.execute(
            `UPDATE perfumes
             SET nombre = ?, marca = ?, precio = ?, stock = ?,
                 imagen = COALESCE(?, imagen)
             WHERE id = ?`,
            [nombre, marca, precio, stock, fotoGuardada?.ruta ?? null, id]
        );
    } catch (error) {
        if (fotoGuardada) {
            await quitarFoto(fotoGuardada.archivo).catch(console.error);
        }

        console.error("Error al editar perfume:", error.code ?? error.name);
        return res.status(500).json({ error: "No se pudo editar el perfume." });
    }

    if (resultado.affectedRows === 0) {
        if (fotoGuardada) {
            await quitarFoto(fotoGuardada.archivo).catch(console.error);
        }

        return res.status(404).json({ error: "Perfume no encontrado." });
    }

    return res.status(200).json({ mensaje: "Perfume actualizado", id });
}

router.put("/:id",verificarToken,requerirAdmin,recibirFoto,editarPerfumeConFoto,actualizarPerfume);
router.patch("/:id", verificarToken, requerirAdmin, actualizarPerfume);

router.delete("/:id", verificarToken, requerirAdmin, async (req, res) => {
    const id = Number(req.params.id);

    if (!/^[1-9]\d*$/.test(req.params.id) || id > 4294967295) {
        return res.status(400).json({
            errores: { id: "Escribe un ID entero positivo válido" }
        });
    }

    try {
        const [resultado] = await db.execute(
            "DELETE FROM perfumes WHERE id = ?",
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Perfume no encontrado" });
        }

        return res.status(204).end();
    } catch (error) {
        console.error("Error al eliminar perfume:", error.code ?? error.name);
        return res.status(500).json({ error: "No se pudo eliminar el perfume" });
    }
});

export default router;