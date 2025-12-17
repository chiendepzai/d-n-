// Lưu trong RAM -> Production thì chuyển sang Redis
let revokedTokens = new Set();

exports.revokeToken = (token) => {
  revokedTokens.add(token);
};

exports.isTokenRevoked = (token) => {
  return revokedTokens.has(token);
};
