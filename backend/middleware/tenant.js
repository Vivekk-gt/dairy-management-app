const jwt = require("jsonwebtoken");

// Only login/register are public
const PUBLIC_PATHS = ["/auth/login", "/auth/register"];

module.exports = (req, res, next) => {
    const isPublic = req.path === "/" || PUBLIC_PATHS.some(p => req.path.startsWith(p));

    const authHeader = req.headers.authorization;
    if (!authHeader) {
        req.companyId = null;
        req.authUserId = null;
        req.authEmail = null;
        if (isPublic) return next();
        console.warn(`[TENANT] No auth header on ${req.method} ${req.path}`);
        return res.status(401).json({ error: "Authentication required" });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
        req.companyId = null;
        req.authUserId = null;
        req.authEmail = null;
        if (isPublic) return next();
        return res.status(401).json({ error: "Invalid token format" });
    }

    try {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            console.error("[TENANT] JWT_SECRET not configured");
            return res.status(500).json({ error: "Server misconfigured" });
        }

        const decoded = jwt.verify(token, secret);
        req.companyId = decoded.email ? decoded.email.toLowerCase().trim() : null;
        req.authEmail = decoded.email ? decoded.email.toLowerCase().trim() : null;
        req.authUserId = decoded.id || null;

        if (!req.companyId && !isPublic) {
            console.warn(`[TENANT] Token missing email on ${req.method} ${req.path}`);
            return res.status(401).json({ error: "Invalid token: missing tenant identity" });
        }

        console.log(`[TENANT] ${req.method} ${req.path} → companyId=${req.companyId}`);
        next();
    } catch (err) {
        req.companyId = null;
        req.authUserId = null;
        req.authEmail = null;
        if (isPublic) return next();
        console.warn(`[TENANT] JWT verify failed on ${req.method} ${req.path}: ${err.message}`);
        return res.status(401).json({ error: "Token expired or invalid" });
    }
};
