module.exports = (req, res, next) => {
    // For now, hardcode the default company. 
    // In future, this will be extracted from JWT or headers.
    req.companyId = "6617deadbeef000000000001";
    next();
};
