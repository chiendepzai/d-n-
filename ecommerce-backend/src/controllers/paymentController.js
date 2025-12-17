const config = require('config');
const querystring = require('qs');
const crypto = require('crypto');
const { updateOrderPaymentStatus } = require('../services/orderService');
const { createVnpayUrl } = require('../services/paymentService');

function sortObject(obj) {
    let sorted = {};
    let str = [];
    let key;
    for (key in obj) {
        if (obj.hasOwnProperty(key)) {
            str.push(encodeURIComponent(key));
        }
    }
    str.sort();
    for (key = 0; key < str.length; key++) {
        sorted[str[key]] = encodeURIComponent(obj[str[key]]).replace(/%20/g, "+");
    }
    return sorted;
}

function createPaymentUrl(req, res, next) {
    const ipAddr = req.headers['x-forwarded-for'] ||
        req.connection.remoteAddress ||
        req.socket.remoteAddress ||
        req.connection.socket.remoteAddress;

    const orderId = req.body.orderId;
    const amount = req.body.amount;
    const bankCode = req.body.bankCode;
    const orderDescription = req.body.orderDescription;
    const language = req.body.language;

    const vnpUrl = createVnpayUrl(ipAddr, orderId, amount, orderDescription, language, bankCode);

    res.status(200).json({ code: '00', data: vnpUrl });
}

async function vnpayReturn(req, res, next) {
    let vnp_Params = req.query;
    const secureHash = vnp_Params['vnp_SecureHash'];

    delete vnp_Params['vnp_SecureHash'];
    delete vnp_Params['vnp_SecureHashType'];

    vnp_Params = sortObject(vnp_Params);

    const secretKey = config.get('vnp_HashSecret');
    const signData = querystring.stringify(vnp_Params, { encode: false });
    const hmac = crypto.createHmac("sha512", secretKey);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest("hex");

    if (secureHash === signed) {
        const orderId = vnp_Params['vnp_TxnRef'];
        const responseCode = vnp_Params['vnp_ResponseCode'];
        if (responseCode == '00') {
            await updateOrderPaymentStatus(orderId, 'paid');
            // Here you should redirect to a success page on your frontend
            res.status(200).json({ code: '00', message: 'Success' });
        } else {
            await updateOrderPaymentStatus(orderId, 'failed');
            // Here you should redirect to a failure page on your frontend
            res.status(200).json({ code: responseCode, message: 'Failed' });
        }
    } else {
        // Here you should redirect to a failure page on your frontend
        res.status(200).json({ code: '97', message: 'Checksum failed' });
    }
}

async function vnpayIpn(req, res, next) {
    let vnp_Params = req.query;
    let secureHash = vnp_Params['vnp_SecureHash'];

    delete vnp_Params['vnp_SecureHash'];
    delete vnp_Params['vnp_SecureHashType'];

    vnp_Params = sortObject(vnp_Params);
    let secretKey = config.get('vnp_HashSecret');
    let signData = querystring.stringify(vnp_Params, { encode: false });
    let hmac = crypto.createHmac("sha512", secretKey);
    let signed = hmac.update(Buffer.from(signData, 'utf-8')).digest("hex");

    if (secureHash === signed) {
        let orderId = vnp_Params['vnp_TxnRef'];
        let rspCode = vnp_Params['vnp_ResponseCode'];
        if (rspCode == '00') {
            await updateOrderPaymentStatus(orderId, 'paid');
            res.status(200).json({ RspCode: '00', Message: 'success' })
        }
        else {
            await updateOrderPaymentStatus(orderId, 'failed');
            res.status(200).json({ RspCode: '00', Message: 'success' })
        }
    }
    else {
        res.status(200).json({ RspCode: '97', Message: 'Fail checksum' })
    }
}

module.exports = {
    createPaymentUrl,
    vnpayReturn,
    vnpayIpn,
};
