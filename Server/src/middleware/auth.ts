import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ACCESS_TOKEN_COOKIE } from '../utils/authCookies';

const JWT_SECRET = process.env.JWT_SECRET || 'authorization-secret';

export function authenticateJWT(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const token = req.cookies?.[ACCESS_TOKEN_COOKIE] || bearerToken;
    if (token) {
        try {
            (req as any).user = jwt.verify(token, JWT_SECRET);
            next();
        } catch {
            res.status(401).json({ error: 'Invalid or expired token' });
        }
    } else {
        res.status(401).json({ error: 'Authorization header missing or malformed' });
    }
}
