import { Request, Response } from 'express';
import { Connection } from 'odbc';
import * as authorizationService from '../../services/authorization/authorizationService';
import {
    ACCESS_TOKEN_COOKIE,
    REFRESH_TOKEN_COOKIE,
    accessTokenCookieOptions,
    clearAuthCookies,
    refreshTokenCookieOptions,
} from '../../utils/authCookies';

function parsePositiveInteger(value: unknown, defaultValue: number): number | undefined {
    if (value === undefined) return defaultValue;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export async function createRole(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const role = await authorizationService.createRole(conn, req.body, Number((req as any).user?.userId) || null);
        res.status(201).json({ success: true, data: role });
    } catch (error) {
        console.error('Error creating role:', error);
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function updateRole(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const role = await authorizationService.updateRole(conn, Number(req.params.roleId), req.body, Number((req as any).user?.userId) || null);
        res.status(200).json({ success: true, data: role });
    } catch (error) {
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function listRoles(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const roleKind = typeof req.query.roleKind === 'string' ? req.query.roleKind.toUpperCase() : undefined;
        if (roleKind !== undefined && roleKind !== 'EMPLOYEE' && roleKind !== 'CUSTOMER') {
            res.status(400).json({ success: false, message: 'roleKind must be EMPLOYEE or CUSTOMER' });
            return;
        }
        if (req.query.roleName !== undefined && typeof req.query.roleName !== 'string') {
            res.status(400).json({ success: false, message: 'roleName must be a string' });
            return;
        }
        const roleName = typeof req.query.roleName === 'string' ? req.query.roleName.trim() : undefined;
        const page = parsePositiveInteger(req.query.page, 1);
        const pageSize = parsePositiveInteger(req.query.pageSize, 20);
        if (page === undefined || pageSize === undefined || pageSize > 100) {
            res.status(400).json({ success: false, message: 'page must be positive and pageSize must be between 1 and 100' });
            return;
        }
        const result = await authorizationService.listRoles(
            conn,
            roleKind as 'EMPLOYEE' | 'CUSTOMER' | undefined,
            roleName,
            page,
            pageSize,
        );
        res.status(200).json({
            success: true,
            data: result.roles,
            pagination: result.pagination,
            roleCounts: result.roleCounts,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
}

export async function getRoleOptions(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const roleKind = typeof req.query.roleKind === 'string' ? req.query.roleKind.toUpperCase() : undefined;
        if (roleKind !== undefined && roleKind !== 'EMPLOYEE' && roleKind !== 'CUSTOMER') {
            res.status(400).json({ success: false, message: 'roleKind must be EMPLOYEE or CUSTOMER' });
            return;
        }
        const options = await authorizationService.getRoleOptions(conn, roleKind as 'EMPLOYEE' | 'CUSTOMER' | undefined);
        res.status(200).json({ success: true, data: options });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
}

export async function listUsersByRole(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const roleId = Number(req.params.roleId);
        if (!Number.isSafeInteger(roleId) || roleId <= 0) {
            res.status(400).json({ success: false, message: 'roleId must be a positive integer' });
            return;
        }
        if (req.query.search !== undefined && typeof req.query.search !== 'string') {
            res.status(400).json({ success: false, message: 'search must be a string' });
            return;
        }
        const parsePositiveInteger = (value: unknown, defaultValue: number): number | undefined => {
            if (value === undefined) return defaultValue;
            if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
            const parsed = Number(value);
            return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
        };
        const page = parsePositiveInteger(req.query.page, 1);
        const pageSize = parsePositiveInteger(req.query.pageSize, 20);
        if (page === undefined || pageSize === undefined || pageSize > 100) {
            res.status(400).json({ success: false, message: 'page must be positive and pageSize must be between 1 and 100' });
            return;
        }
        const result = await authorizationService.listUsersByRoleId(
            conn,
            roleId,
            typeof req.query.search === 'string' ? req.query.search.trim() : undefined,
            page,
            pageSize,
        );
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        const message = (error as Error).message;
        res.status(message === 'Role not found' ? 404 : 500).json({ success: false, message });
    }
}

export async function getRoleDetails(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        res.status(200).json({ success: true, data: await authorizationService.getRoleDetails(conn, Number(req.params.roleId)) });
    } catch (error) {
        res.status(404).json({ success: false, message: (error as Error).message });
    }
}

export async function deactivateRole(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        await authorizationService.deactivateRole(conn, Number(req.params.roleId), Number((req as any).user?.userId) || null);
        res.status(200).json({ success: true, message: 'Role deactivated' });
    } catch (error) {
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function getPermissionCatalog(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const roleKind = typeof req.query.roleKind === 'string' ? req.query.roleKind.toUpperCase() : undefined;
        if (roleKind === undefined) {
            res.status(400).json({ success: false, message: 'roleKind query parameter is required' });
            return;
        }
        if (roleKind !== 'EMPLOYEE' && roleKind !== 'CUSTOMER') {
            res.status(400).json({ success: false, message: 'roleKind must be EMPLOYEE or CUSTOMER' });
            return;
        }
        res.status(200).json({
            success: true,
            data: await authorizationService.getPermissionCatalog(conn, roleKind as 'EMPLOYEE' | 'CUSTOMER'),
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
}

export async function createUser(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const user = await authorizationService.createUser(conn, req.body, Number((req as any).user?.userId) || null);
        res.status(201).json({ success: true, data: user });
    } catch (error) {
        console.error('Error creating user:', error);
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function updateUser(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const user = await authorizationService.updateUser(conn, Number(req.params.userId), req.body, Number((req as any).user?.userId) || null);
        res.status(200).json({ success: true, data: user });
    } catch (error) {
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function getUserById(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const user = await authorizationService.getUserById(conn, Number(req.params.userId));
        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }
        res.status(200).json({ success: true, data: user });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
}

export async function updateUserStatus(req: Request, res: Response, conn: Connection): Promise<void> {
    const activeStatus = req.body?.activeStatus;
    if (activeStatus !== 'Y' && activeStatus !== 'N') {
        res.status(400).json({ success: false, message: 'activeStatus must be Y or N' });
        return;
    }
    try {
        const user = await authorizationService.setUserActiveStatus(
            conn,
            Number(req.params.userId),
            activeStatus,
            Number((req as any).user?.userId) || null,
        );
        res.status(200).json({ success: true, data: user });
    } catch (error) {
        const message = (error as Error).message;
        res.status(message === 'User not found' ? 404 : 400).json({ success: false, message });
    }
}

export async function removeRole(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        await authorizationService.removeUserRole(conn, Number(req.params.userId), Number(req.params.roleId));
        res.status(200).json({ success: true, message: 'Role removed from user' });
    } catch (error) {
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function listUsers(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const userType = typeof req.query.userType === 'string' ? req.query.userType.toUpperCase() : undefined;
        if (userType !== 'EMPLOYEE' && userType !== 'CUSTOMER') {
            res.status(400).json({ success: false, message: 'userType query parameter must be EMPLOYEE or CUSTOMER' });
            return;
        }
        if (req.query.search !== undefined && typeof req.query.search !== 'string') {
            res.status(400).json({ success: false, message: 'search must be a string' });
            return;
        }
        const parsePositiveInteger = (value: unknown, defaultValue: number): number | undefined => {
            if (value === undefined) return defaultValue;
            if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
            const parsed = Number(value);
            return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
        };
        const page = parsePositiveInteger(req.query.page, 1);
        const pageSize = parsePositiveInteger(req.query.pageSize, 20);
        if (page === undefined || pageSize === undefined || pageSize > 100) {
            res.status(400).json({ success: false, message: 'page must be positive and pageSize must be between 1 and 100' });
            return;
        }
        const result = await authorizationService.listUsers(
            conn,
            userType,
            typeof req.query.search === 'string' ? req.query.search.trim() : undefined,
            page,
            pageSize,
        );
        res.status(200).json({
            success: true,
            data: result.users,
            pagination: result.pagination,
            userCounts: result.userCounts,
        });
    } catch (error) {
        console.error('Error listing users:', error);
        res.status(500).json({ success: false, message: (error as Error).message });
    }
}

export async function getUserRoleSummary(req: Request, res: Response, conn: Connection): Promise<void> {
    const user = (req as any).user ?? null;

    if (!user) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
    }

    const roles = await authorizationService.getUserRoles(conn, Number(user.userId));
    res.status(200).json({
        userId: user.userId,
        userType: user.userType ?? 'EMPLOYEE',
        customerId: user.customerId ?? null,
        roles,
    });
}

export async function login(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const tokenPair = await authorizationService.login(conn, req.body);
        res.cookie(ACCESS_TOKEN_COOKIE, tokenPair.accessToken, accessTokenCookieOptions);
        res.cookie(REFRESH_TOKEN_COOKIE, tokenPair.refreshToken, refreshTokenCookieOptions);
        res.status(200).json({ success: true, data: { authenticated: true, firstLogin: tokenPair.firstLogin } });
    } catch (error) {
        console.error('Login error:', error);
        const status = error instanceof authorizationService.AmbiguousEmailLoginError ? 409 : 401;
        res.status(status).json({ success: false, message: (error as Error).message });
    }
}

export async function refreshToken(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
        const { accessToken } = await authorizationService.refreshToken(conn, refreshToken);
        res.cookie(ACCESS_TOKEN_COOKIE, accessToken, accessTokenCookieOptions);
        res.status(200).json({ success: true, data: { authenticated: true } });
    } catch (error) {
        res.status(401).json({ success: false, message: (error as Error).message });
    }
}

export async function getSession(req: Request, res: Response, conn: Connection): Promise<void> {
    const userId = Number((req as any).user?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
    }
    try {
        const user = await authorizationService.getUserSession(conn, userId);
        if (!user) {
            res.status(401).json({ success: false, message: 'Unauthorized' });
            return;
        }
        res.status(200).json({ success: true, data: { user } });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
}

export function logout(_req: Request, res: Response): void {
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: { loggedOut: true } });
}

export async function forgotPassword(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const result = await authorizationService.sendResetLink(conn, req.body.loginUserName);
        res.status(200).json({ success: true, data: result });
    } catch (error) {
        console.error('Error sending password reset link:', error);
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function validateResetToken(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        const result = await authorizationService.validateResetOtp(conn, req.body.loginUserName, req.body.otp);
        res.status(200).json({ success: true, data: result });
    } catch (error) {
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}

export async function resetPassword(req: Request, res: Response, conn: Connection): Promise<void> {
    try {
        await authorizationService.resetPassword(conn, req.body.resetToken, req.body.newPassword, req.body.confirmPassword);
        res.status(200).json({ success: true, data: { message: 'Password reset successful' } });
    } catch (error) {
        res.status(400).json({ success: false, message: (error as Error).message });
    }
}
