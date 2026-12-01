// src/routes/postsRoutes.js
const express = require('express');
const router = express.Router();
const postsController = require('../controllers/postsController');
const upload = require('../middlewares/upload');
const { autenticar, autenticarOpcional, soloAdmin } = require('../middlewares/auth');

// Lectura pública
router.get('/', autenticarOpcional, postsController.getPosts);
// "/faq" debe ir antes de "/:id" para que no lo tome como un id
router.get('/faq', postsController.getFaq);
router.get('/:id', autenticarOpcional, postsController.getPostById);

// Requieren sesión. En crear, "autenticar" va antes de "upload" para que
// nadie sin sesión pueda subir imágenes al servidor.
router.post('/', autenticar, upload.single('imagen'), postsController.crearPost);
router.put('/:id', autenticar, postsController.actualizarPost);
router.put('/:id/resolver', autenticar, postsController.marcarResuelto);
router.post('/:id/like', autenticar, postsController.toggleLike);

// Borrar: el dueño del post o un admin (la validación está en el controlador)
router.delete('/:id', autenticar, postsController.eliminarPost);

// Solo admin
router.put('/:id/destacar', autenticar, soloAdmin, postsController.destacarPost);
router.put('/:id/quitar-destacado', autenticar, soloAdmin, postsController.quitarDestacado);
router.put('/:id/faq', autenticar, soloAdmin, postsController.agregarFaq);
router.put('/:id/quitar-faq', autenticar, soloAdmin, postsController.quitarFaq);

module.exports = router;