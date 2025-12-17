const express = require('express');
const router = express.Router();
const { createPaymentUrl, vnpayReturn, vnpayIpn } = require('../controllers/paymentController');

// Route to create a VNPAY payment URL
router.post('/create_payment_url', createPaymentUrl);

// Route to handle the return URL from VNPAY
router.get('/vnpay_return', vnpayReturn);

// Route to handle the IPN URL from VNPAY
router.get('/vnpay_ipn', vnpayIpn);

module.exports = router;
