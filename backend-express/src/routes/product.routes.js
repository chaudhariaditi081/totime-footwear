const express = require('express');
const {
  getProducts,
  getAdminProducts,
  getProductById,
  getFeaturedProducts,
  createProduct,
  updateProduct,
  deactivateProduct,
} = require('../controllers/product.controller');
const { listProductImages, addProductImage, uploadProductImage, updateProductImage, deleteProductImage } = require('../controllers/product-media.controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', getProducts);
router.get('/featured', getFeaturedProducts);
router.get('/admin/list', authenticateToken, requireAdmin, getAdminProducts);
router.get('/:id/images', authenticateToken, requireAdmin, listProductImages);
router.post('/:id/images/upload', authenticateToken, requireAdmin, uploadProductImage);
router.post('/:id/images', authenticateToken, requireAdmin, addProductImage);
router.put('/:id/images/:imageId', authenticateToken, requireAdmin, updateProductImage);
router.delete('/:id/images/:imageId', authenticateToken, requireAdmin, deleteProductImage);
router.get('/:id', getProductById);
router.post('/', authenticateToken, requireAdmin, createProduct);
router.put('/:id', authenticateToken, requireAdmin, updateProduct);
router.delete('/:id', authenticateToken, requireAdmin, deactivateProduct);

module.exports = router;
