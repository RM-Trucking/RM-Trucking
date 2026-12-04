import { Connection } from 'odbc';
import { SCHEMA } from '../../config/db2';

const users = `${SCHEMA}."User"`;
const roles = `${SCHEMA}."Role"`;
const userRoles = `${SCHEMA}."UserRoleAssignment"`;
const userStations = `${SCHEMA}."UserStationAssignment"`;
const rolePermissions = `${SCHEMA}."RolePermission"`;
const roleHierarchy = `${SCHEMA}."RoleHierarchyLink"`;
const permissions = `${SCHEMA}."Permission"`;
const resetOtps = `${SCHEMA}."PasswordResetOtp"`;

function mapUserRecord(row: any): UserRecord {
    return {
        userId: Number(row.userId ?? row.USERID),
        userName: String(row.userName ?? row.USERNAME ?? ''),
        loginUserName: String(row.loginUserName ?? row.LOGINUSERNAME ?? ''),
        email: String(row.email ?? row.EMAIL ?? ''),
        passwordHash: String(row.passwordHash ?? row.PASSWORDHASH ?? ''),
        createdAt: row.createdAt ?? row.CREATEDAT,
        createdBy: row.createdBy ?? row.CREATEDBY ?? null,
        activeStatus: String(row.activeStatus ?? row.ACTIVESTATUS ?? '') as UserRecord['activeStatus'],
        userType: String(row.userType ?? row.USERTYPE ?? '') as UserRecord['userType'],
        firstLogin: String(row.firstLogin ?? row.FIRSTLOGIN ?? 'N') as UserRecord['firstLogin'],
        customerId: row.customerId ?? row.CUSTOMERID ?? null,
        companyName: row.companyName ?? row.COMPANYNAME ?? null,
        updatedAt: row.updatedAt ?? row.UPDATEDAT,
        updatedBy: row.updatedBy ?? row.UPDATEDBY ?? null,
    };
}

export interface RoleRecord {
    roleId: number;
    name: string;
    description: string | null;
    roleKind: 'EMPLOYEE' | 'CUSTOMER';
    status: 'ACTIVE' | 'INACTIVE';
    isSystemManaged: 'Y' | 'N';
    createdBy: number | null;
    createdAt: Date;
    updatedBy: number | null;
    updatedAt: Date;
}

export interface UserRecord {
    userId: number;
    userName: string;
    loginUserName: string;
    email: string;
    passwordHash: string;
    createdAt: Date;
    createdBy: number | null;
    activeStatus: 'Y' | 'N';
    userType: 'EMPLOYEE' | 'CUSTOMER';
    firstLogin: 'Y' | 'N';
    customerId: number | null;
    companyName: string | null;
    customerName?: string | null;
    createdByName?: string | null;
    updatedByName?: string | null;
    updatedAt: Date;
    updatedBy: number | null;
}

export async function getPermissionCatalog(conn: Connection): Promise<any[]> {
    return (await conn.query(`SELECT * FROM ${permissions} ORDER BY "applicationCode", "moduleKey", "permissionCode"`)) as any[];
}

export interface PermissionImportRecord {
    permissionCode: string;
    displayName: string;
    applicationCode: 'warehouse' | 'maintenance' | 'network_services';
    permissionKey: string;
    moduleKey: string;
    resourceKey: string;
    actionKey: string;
    description: string | null;
    forEmployee: 'Y' | 'N';
    forCustomer: 'Y' | 'N';
}

export async function upsertPermission(conn: Connection, permission: PermissionImportRecord): Promise<'inserted' | 'updated'> {
    const existing = (await conn.query(
        `SELECT "permissionId" FROM ${permissions} WHERE UPPER("permissionCode") = UPPER(?)`,
        [permission.permissionCode],
    )) as any[];

    if (existing.length > 0) {
        await conn.query(
            `UPDATE ${permissions} SET "displayName" = ?, "applicationCode" = ?, "permissionKey" = ?, "moduleKey" = ?, "resourceKey" = ?, "actionKey" = ?, "description" = ?, "forEmployee" = ?, "forCustomer" = ? WHERE UPPER("permissionCode") = UPPER(?)`,
            [permission.displayName, permission.applicationCode, permission.permissionKey, permission.moduleKey, permission.resourceKey, permission.actionKey, permission.description, permission.forEmployee, permission.forCustomer, permission.permissionCode] as any[],
        );
        return 'updated';
    }

    await conn.query(
        `INSERT INTO ${permissions} ("permissionCode", "displayName", "applicationCode", "permissionKey", "moduleKey", "resourceKey", "actionKey", "description", "forEmployee", "forCustomer") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [permission.permissionCode, permission.displayName, permission.applicationCode, permission.permissionKey, permission.moduleKey, permission.resourceKey, permission.actionKey, permission.description, permission.forEmployee, permission.forCustomer] as any[],
    );
    return 'inserted';
}

export async function getPermissionsByCodes(conn: Connection, permissionCodes: string[]): Promise<any[]> {
    if (permissionCodes.length === 0) return [];
    const marks = permissionCodes.map(() => '?').join(', ');
    return (await conn.query(
        `SELECT * FROM ${permissions} WHERE UPPER("permissionCode") IN (${marks})`,
        permissionCodes.map((code) => code.toUpperCase()),
    )) as any[];
}

export async function getRoleById(conn: Connection, roleId: number): Promise<RoleRecord | null> {
    const rows = (await conn.query(`SELECT * FROM ${roles} WHERE "roleId" = ?`, [roleId])) as RoleRecord[];
    return rows[0] ?? null;
}

export async function getRoleByName(conn: Connection, name: string, roleKind: 'EMPLOYEE' | 'CUSTOMER'): Promise<RoleRecord | null> {
    const rows = (await conn.query(`SELECT * FROM ${roles} WHERE UPPER("name") = UPPER(?) AND "roleKind" = ?`, [name, roleKind])) as RoleRecord[];
    return rows[0] ?? null;
}

function buildRoleFilters(roleKind?: 'EMPLOYEE' | 'CUSTOMER', roleName?: string, includeRoleKind = true): { whereClause: string; values: string[] } {
    const filters: string[] = ['"status" = ?'];
    const values: string[] = ['ACTIVE'];
    if (includeRoleKind && roleKind) {
        filters.push('"roleKind" = ?');
        values.push(roleKind);
    }
    if (roleName?.trim()) {
        filters.push('UPPER("name") LIKE UPPER(?)');
        values.push(`%${roleName.trim()}%`);
    }
    return { whereClause: ` WHERE ${filters.join(' AND ')}`, values };
}

export async function getRoles(
    conn: Connection,
    roleKind?: 'EMPLOYEE' | 'CUSTOMER',
    roleName?: string,
    page = 1,
    pageSize = 20,
): Promise<RoleRecord[]> {
    const { whereClause, values } = buildRoleFilters(roleKind, roleName);
    const offset = (page - 1) * pageSize;
    return (await conn.query(
        `SELECT * FROM ${roles}${whereClause} ORDER BY "name" OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`,
        [...values, offset, pageSize],
    )) as RoleRecord[];
}

export async function countRoles(conn: Connection, roleKind?: 'EMPLOYEE' | 'CUSTOMER', roleName?: string): Promise<number> {
    const { whereClause, values } = buildRoleFilters(roleKind, roleName);
    const rows = (await conn.query(`SELECT COUNT(*) AS "totalCount" FROM ${roles}${whereClause}`, values)) as Array<{ totalCount?: number; TOTALCOUNT?: number }>;
    return Number(rows[0]?.totalCount ?? rows[0]?.TOTALCOUNT ?? 0);
}

export async function countRolesByKind(conn: Connection, roleName?: string): Promise<Record<'EMPLOYEE' | 'CUSTOMER', number>> {
    const { whereClause, values } = buildRoleFilters(undefined, roleName, false);
    const rows = (await conn.query(
        `SELECT "roleKind", COUNT(*) AS "roleCount" FROM ${roles}${whereClause} GROUP BY "roleKind"`,
        values,
    )) as Array<{ roleKind?: string; ROLEKIND?: string; roleCount?: number; ROLECOUNT?: number }>;
    const counts: Record<'EMPLOYEE' | 'CUSTOMER', number> = { EMPLOYEE: 0, CUSTOMER: 0 };
    for (const row of rows) {
        const roleKind = String(row.roleKind ?? row.ROLEKIND ?? '').toUpperCase();
        if (roleKind === 'EMPLOYEE' || roleKind === 'CUSTOMER') {
            counts[roleKind] = Number(row.roleCount ?? row.ROLECOUNT ?? 0);
        }
    }
    return counts;
}

export async function getRoleOptions(conn: Connection, roleKind?: 'EMPLOYEE' | 'CUSTOMER'): Promise<Array<Pick<RoleRecord, 'roleId' | 'name' | 'roleKind'>>> {
    const roleKindFilter = roleKind ? ' AND "roleKind" = ?' : '';
    const values = roleKind ? ['ACTIVE', roleKind] : ['ACTIVE'];
    return (await conn.query(
        `SELECT "roleId", "name", "roleKind" FROM ${roles} WHERE "status" = ?${roleKindFilter} ORDER BY "name"`,
        values,
    )) as Array<Pick<RoleRecord, 'roleId' | 'name' | 'roleKind'>>;
}

export async function getParentRoleIds(conn: Connection, childRoleId: number): Promise<number[]> {
    const rows = (await conn.query(
        `SELECT "parentRoleId" FROM ${roleHierarchy} WHERE "childRoleId" = ? ORDER BY "parentRoleId"`,
        [childRoleId],
    )) as Array<{ parentRoleId: number }>;
    return rows.map(({ parentRoleId }) => Number(parentRoleId));
}

export async function getParentRoles(conn: Connection, childRoleId: number): Promise<Array<Pick<RoleRecord, 'roleId' | 'name'>>> {
    return (await conn.query(
        `SELECT r."roleId", r."name" FROM ${roleHierarchy} h INNER JOIN ${roles} r ON r."roleId" = h."parentRoleId" WHERE h."childRoleId" = ? ORDER BY r."name"`,
        [childRoleId],
    )) as Array<Pick<RoleRecord, 'roleId' | 'name'>>;
}

export async function assignParentRole(conn: Connection, parentRoleId: number, childRoleId: number, createdBy: number | null): Promise<void> {
    await conn.query(
        `INSERT INTO ${roleHierarchy} ("parentRoleId", "childRoleId", "createdBy", "createdAt") VALUES (?, ?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE))`,
        [parentRoleId, childRoleId, createdBy] as any[],
    );
}

function withCause(message: string, cause: unknown): Error {
    const error = new Error(message);
    (error as Error & { cause?: unknown }).cause = cause;
    return error;
}

export async function replaceParentRoles(conn: Connection, childRoleId: number, parentRoleIds: number[], createdBy: number | null): Promise<void> {
    try {
        await conn.query(`DELETE FROM ${roleHierarchy} WHERE "childRoleId" = ?`, [childRoleId]);
        for (const parentRoleId of parentRoleIds) {
            await assignParentRole(conn, parentRoleId, childRoleId, createdBy);
        }
    } catch (error) {
        throw withCause(`RoleHierarchyLink operation failed for childRoleId=${childRoleId}`, error);
    }
}

export async function insertRole(conn: Connection, input: {
    name: string;
    description: string | null;
    roleKind: 'EMPLOYEE' | 'CUSTOMER';
    status: 'ACTIVE' | 'INACTIVE';
    isSystemManaged?: 'Y' | 'N';
    createdBy: number | null;
}): Promise<RoleRecord> {
    try {
        await conn.query(
            `INSERT INTO ${roles} ("name", "description", "roleKind", "status", "isSystemManaged", "createdBy", "createdAt", "updatedBy", "updatedAt") VALUES (?, ?, ?, ?, ?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE), ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE))`,
            [input.name, input.description, input.roleKind, input.status, input.isSystemManaged ?? 'N', input.createdBy, input.createdBy] as any[],
        );
    } catch (error) {
        throw withCause(`Role INSERT failed for name=${input.name}`, error);
    }
    const role = await getRoleByName(conn, input.name, input.roleKind);
    if (!role) throw new Error('Failed to retrieve the created role');
    return role;
}

export async function updateRole(conn: Connection, roleId: number, input: {
    name?: string;
    description?: string | null;
    roleKind?: 'EMPLOYEE' | 'CUSTOMER';
    status?: 'ACTIVE' | 'INACTIVE';
    isSystemManaged?: 'Y' | 'N';
    updatedBy?: number | null;
}): Promise<void> {
    const sets: string[] = [];
    const values: any[] = [];
    for (const [field, column] of [
        ['name', 'name'],
        ['description', 'description'],
        ['roleKind', 'roleKind'],
        ['status', 'status'],
        ['isSystemManaged', 'isSystemManaged'],
        ['updatedBy', 'updatedBy'],
    ] as const) {
        if (input[field] !== undefined) {
            sets.push(`"${column}" = ?`);
            values.push(input[field]);
        }
    }
    if (sets.length === 0) return;
    sets.push('"updatedAt" = (CURRENT_TIMESTAMP - CURRENT_TIMEZONE)');
    try {
        await conn.query(`UPDATE ${roles} SET ${sets.join(', ')} WHERE "roleId" = ?`, [...values, roleId] as any[]);
    } catch (error) {
        throw withCause(`Role UPDATE failed for roleId=${roleId}`, error);
    }
}

export async function getRolePermissionCodes(conn: Connection, roleId: number): Promise<string[]> {
    const rows = (await conn.query(`SELECT "permissionCode" FROM ${rolePermissions} WHERE "roleId" = ?`, [roleId])) as Array<{ permissionCode: string }>;
    return rows.map(({ permissionCode }) => permissionCode);
}

export async function replaceRolePermissions(conn: Connection, roleId: number, permissionCodes: string[], grantedBy: number | null): Promise<void> {
    const permissionRows = await getPermissionsByCodes(conn, permissionCodes);
    if (permissionRows.length !== permissionCodes.length) throw new Error('One or more permission codes were not found');

    try {
        await conn.query(`DELETE FROM ${rolePermissions} WHERE "roleId" = ?`, [roleId]);
    } catch (error) {
        throw withCause(`RolePermission DELETE failed for roleId=${roleId}`, error);
    }
    for (const permission of permissionRows) {
        const permissionCode = String(permission.permissionCode ?? permission.PERMISSIONCODE);
        try {
            await conn.query(
                `INSERT INTO ${rolePermissions} ("roleId", "permissionCode", "grantedBy", "createdAt") VALUES (?, ?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE))`,
                [roleId, permissionCode, grantedBy] as any[],
            );
        } catch (error) {
            throw withCause(`RolePermission INSERT failed for roleId=${roleId}, permissionCode=${permissionCode}`, error);
        }
    }
}

export async function getUserById(conn: Connection, userId: number): Promise<UserRecord | null> {
    const rows = (await conn.query(`SELECT * FROM ${users} WHERE "userId" = ?`, [userId])) as any[];
    return rows[0] ? mapUserRecord(rows[0]) : null;
}

export async function getUserNameById(conn: Connection, userId: number | null): Promise<string | null> {
    if (userId === null) return null;
    const rows = (await conn.query(`SELECT "userName" FROM ${users} WHERE "userId" = ?`, [userId])) as Array<{ userName?: string; USERNAME?: string }>;
    const userName = rows[0]?.userName ?? rows[0]?.USERNAME;
    return userName === undefined ? null : String(userName);
}

export async function getUserByLoginName(conn: Connection, loginUserName: string): Promise<UserRecord | null> {
    const rows = (await conn.query(`SELECT * FROM ${users} WHERE UPPER("loginUserName") = UPPER(?)`, [loginUserName])) as any[];
    return rows[0] ? mapUserRecord(rows[0]) : null;
}

export async function getUserByName(conn: Connection, userName: string): Promise<UserRecord | null> {
    const rows = (await conn.query(
        `SELECT * FROM ${users} WHERE UPPER("userName") = UPPER(?) OR UPPER("loginUserName") = UPPER(?)`,
        [userName, userName],
    )) as any[];
    return rows[0] ? mapUserRecord(rows[0]) : null;
}

export async function getUserByEmail(conn: Connection, email: string): Promise<UserRecord | null> {
    const rows = (await conn.query(`SELECT * FROM ${users} WHERE UPPER("email") = UPPER(?)`, [email])) as any[];
    return rows[0] ? mapUserRecord(rows[0]) : null;
}

export async function getUsersByEmail(conn: Connection, email: string): Promise<UserRecord[]> {
    const rows = (await conn.query(
        `SELECT * FROM ${users} WHERE UPPER("email") = UPPER(?) ORDER BY "userId"`,
        [email],
    )) as any[];
    return rows.map(mapUserRecord);
}

function buildUserFilters(
    userType?: 'EMPLOYEE' | 'CUSTOMER',
    search?: string,
    roleId?: number,
): { whereClause: string; values: (string | number)[] } {
    const filters: string[] = [];
    const values: (string | number)[] = [];
    if (roleId !== undefined) {
        filters.push(`EXISTS (SELECT 1 FROM ${userRoles} ur WHERE ur."userId" = u."userId" AND ur."roleId" = ?)`);
        values.push(roleId);
    }
    if (userType !== undefined) {
        filters.push('u."userType" = ?');
        values.push(userType);
    }
    const normalizedSearch = search?.trim();
    if (normalizedSearch) {
        filters.push('(UPPER(u."userName") LIKE UPPER(?) OR UPPER(u."loginUserName") LIKE UPPER(?) OR UPPER(u."email") LIKE UPPER(?))');
        const pattern = `%${normalizedSearch}%`;
        values.push(pattern, pattern, pattern);
    }
    return { whereClause: ` WHERE ${filters.join(' AND ')}`, values };
}

const userListSelect = `SELECT u."userId", u."userName", u."loginUserName", u."email", u."createdAt", u."createdBy", u."activeStatus", u."userType", u."customerId", u."companyName", u."updatedAt", u."updatedBy", c."customerName", creator."userName" AS "createdByName", updater."userName" AS "updatedByName" FROM ${users} u LEFT JOIN ${SCHEMA}."Customer" c ON c."customerId" = u."customerId" LEFT JOIN ${users} creator ON creator."userId" = u."createdBy" LEFT JOIN ${users} updater ON updater."userId" = u."updatedBy"`;

export async function getUserListItemById(conn: Connection, userId: number): Promise<UserRecord | null> {
    const rows = (await conn.query(
        `${userListSelect} WHERE u."userId" = ?`,
        [userId],
    )) as UserRecord[];
    return rows[0] ?? null;
}

export async function getUsers(
    conn: Connection,
    userType: 'EMPLOYEE' | 'CUSTOMER',
    search: string | undefined,
    page: number,
    pageSize: number,
): Promise<UserRecord[]> {
    const { whereClause, values } = buildUserFilters(userType, search);
    const offset = (page - 1) * pageSize;
    return (await conn.query(
        `${userListSelect}${whereClause} ORDER BY u."userName" OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`,
        [...values, offset, pageSize],
    )) as UserRecord[];
}

export async function getUsersByRoleId(conn: Connection, roleId: number, search: string | undefined, page: number, pageSize: number): Promise<UserRecord[]> {
    const { whereClause, values } = buildUserFilters(undefined, search, roleId);
    const offset = (page - 1) * pageSize;
    return (await conn.query(
        `${userListSelect}${whereClause} ORDER BY u."userName" OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`,
        [...values, offset, pageSize],
    )) as UserRecord[];
}

export async function countUsers(conn: Connection, userType: 'EMPLOYEE' | 'CUSTOMER', search?: string): Promise<number> {
    const { whereClause, values } = buildUserFilters(userType, search);
    const rows = (await conn.query(
        `SELECT COUNT(*) AS "totalCount" FROM ${users} u${whereClause}`,
        values,
    )) as Array<{ totalCount?: number; TOTALCOUNT?: number }>;
    return Number(rows[0]?.totalCount ?? rows[0]?.TOTALCOUNT ?? 0);
}

export async function countUsersByRoleId(conn: Connection, roleId: number, search?: string): Promise<number> {
    const { whereClause, values } = buildUserFilters(undefined, search, roleId);
    const rows = (await conn.query(
        `SELECT COUNT(*) AS "totalCount" FROM ${users} u${whereClause}`,
        values,
    )) as Array<{ totalCount?: number; TOTALCOUNT?: number }>;
    return Number(rows[0]?.totalCount ?? rows[0]?.TOTALCOUNT ?? 0);
}

export async function countUsersByRoleIds(conn: Connection, roleIds: number[]): Promise<Record<number, number>> {
    const counts: Record<number, number> = Object.fromEntries(roleIds.map((roleId) => [roleId, 0]));
    if (roleIds.length === 0) return counts;
    const placeholders = roleIds.map(() => '?').join(', ');
    const rows = (await conn.query(
        `SELECT "roleId", COUNT(DISTINCT "userId") AS "userCount" FROM ${userRoles} WHERE "roleId" IN (${placeholders}) GROUP BY "roleId"`,
        roleIds,
    )) as Array<{ roleId?: number; ROLEID?: number; userCount?: number; USERCOUNT?: number }>;
    for (const row of rows) {
        const roleId = Number(row.roleId ?? row.ROLEID);
        counts[roleId] = Number(row.userCount ?? row.USERCOUNT ?? 0);
    }
    return counts;
}

export async function countUsersByType(conn: Connection): Promise<Record<'EMPLOYEE' | 'CUSTOMER', number>> {
    const rows = (await conn.query(
        `SELECT "userType", COUNT(*) AS "userCount" FROM ${users} GROUP BY "userType"`,
    )) as Array<{ userType?: string; USERTYPE?: string; userCount?: number; USERCOUNT?: number }>;
    const counts: Record<'EMPLOYEE' | 'CUSTOMER', number> = { EMPLOYEE: 0, CUSTOMER: 0 };
    for (const row of rows) {
        const userType = String(row.userType ?? row.USERTYPE ?? '').toUpperCase();
        if (userType === 'EMPLOYEE' || userType === 'CUSTOMER') {
            counts[userType] = Number(row.userCount ?? row.USERCOUNT ?? 0);
        }
    }
    return counts;
}

export async function getUserRoleIds(conn: Connection, userId: number): Promise<number[]> {
    const rows = (await conn.query(
        `SELECT ur."roleId" FROM ${userRoles} ur INNER JOIN ${roles} r ON r."roleId" = ur."roleId" WHERE ur."userId" = ? AND r."status" = 'ACTIVE' ORDER BY ur."roleId"`,
        [userId],
    )) as Array<{ roleId?: number; ROLEID?: number }>;
    return rows.map((row) => Number(row.roleId ?? row.ROLEID));
}

export async function getUserRoleDetailsForUsers(conn: Connection, userIds: number[]): Promise<Array<{ userId: number; roleId: number; roleName: string }>> {
    if (userIds.length === 0) return [];
    const placeholders = userIds.map(() => '?').join(', ');
    const rows = (await conn.query(
        `SELECT ur."userId", ur."roleId", r."name" AS "roleName" FROM ${userRoles} ur INNER JOIN ${roles} r ON r."roleId" = ur."roleId" WHERE r."status" = 'ACTIVE' AND ur."userId" IN (${placeholders}) ORDER BY ur."userId", ur."roleId"`,
        userIds,
    )) as Array<{ userId?: number; USERID?: number; roleId?: number; ROLEID?: number; roleName?: string; ROLENAME?: string }>;
    return rows.map((row) => ({
        userId: Number(row.userId ?? row.USERID),
        roleId: Number(row.roleId ?? row.ROLEID),
        roleName: String(row.roleName ?? row.ROLENAME ?? ''),
    }));
}

export async function getActiveStationIdsForCustomer(conn: Connection, customerId: number, stationIds: number[]): Promise<number[]> {
    if (stationIds.length === 0) return [];
    const placeholders = stationIds.map(() => '?').join(', ');
    const rows = (await conn.query(
        `SELECT "stationId" FROM ${SCHEMA}."Station" WHERE "customerId" = ? AND "activeStatus" = 'Y' AND "stationId" IN (${placeholders})`,
        [customerId, ...stationIds],
    )) as Array<{ stationId?: number; STATIONID?: number }>;
    return rows.map((row) => Number(row.stationId ?? row.STATIONID));
}

export async function getUserStationIds(conn: Connection, userId: number): Promise<number[]> {
    const rows = (await conn.query(
        `SELECT "stationId" FROM ${userStations} WHERE "userId" = ? ORDER BY "stationId"`,
        [userId],
    )) as Array<{ stationId?: number; STATIONID?: number }>;
    return rows.map((row) => Number(row.stationId ?? row.STATIONID));
}

export async function getUserStationDetailsForUsers(conn: Connection, userIds: number[]): Promise<Array<{ userId: number; stationId: number; stationName: string }>> {
    if (userIds.length === 0) return [];
    const placeholders = userIds.map(() => '?').join(', ');
    const rows = (await conn.query(
        `SELECT us."userId", us."stationId", s."stationName" FROM ${userStations} us INNER JOIN ${SCHEMA}."Station" s ON s."stationId" = us."stationId" WHERE us."userId" IN (${placeholders}) ORDER BY us."userId", s."stationName"`,
        userIds,
    )) as Array<{ userId?: number; USERID?: number; stationId?: number; STATIONID?: number; stationName?: string; STATIONNAME?: string }>;
    return rows.map((row) => ({
        userId: Number(row.userId ?? row.USERID),
        stationId: Number(row.stationId ?? row.STATIONID),
        stationName: String(row.stationName ?? row.STATIONNAME ?? ''),
    }));
}

export async function replaceUserStations(conn: Connection, userId: number, stationIds: number[], createdBy: number | null): Promise<void> {
    await conn.query(`DELETE FROM ${userStations} WHERE "userId" = ?`, [userId]);
    for (const stationId of stationIds) {
        await conn.query(
            `INSERT INTO ${userStations} ("userId", "stationId", "createdBy", "createdAt") VALUES (?, ?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE))`,
            [userId, stationId, createdBy] as any[],
        );
    }
}

export async function insertUser(conn: Connection, input: {
    userName: string;
    loginUserName: string;
    email: string;
    passwordHash: string;
    userType: 'EMPLOYEE' | 'CUSTOMER';
    customerId: number | null;
    companyName: string | null;
    createdBy: number | null;
    updatedBy: number | null;
}): Promise<UserRecord> {
    await conn.query(
        `INSERT INTO ${users} ("userName", "loginUserName", "email", "passwordHash", "createdAt", "createdBy", "activeStatus", "userType", "customerId", "companyName", "firstLogin", "updatedAt", "updatedBy") VALUES (?, ?, ?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE), ?, 'Y', ?, ?, ?, 'N', (CURRENT_TIMESTAMP - CURRENT_TIMEZONE), ?)`,
        [input.userName, input.loginUserName, input.email, input.passwordHash, input.createdBy, input.userType, input.customerId, input.companyName, input.updatedBy] as any[],
    );
    const result = (await conn.query(`SELECT IDENTITY_VAL_LOCAL() AS "userId" FROM SYSIBM.SYSDUMMY1`)) as Array<{ userId: number }>;
    const user = await getUserById(conn, Number(result[0]?.userId));
    if (!user) throw new Error('Failed to retrieve the created user');
    return user;
}

export async function updateUser(conn: Connection, userId: number, input: {
    userName?: string;
    email?: string;
    userType?: 'EMPLOYEE' | 'CUSTOMER';
    customerId?: number | null;
    companyName?: string | null;
    activeStatus?: 'Y' | 'N';
    updatedBy?: number | null;
}): Promise<void> {
    const sets: string[] = [];
    const values: any[] = [];
    for (const [field, column] of [
        ['userName', 'userName'],
        ['email', 'email'],
        ['userType', 'userType'],
        ['customerId', 'customerId'],
        ['companyName', 'companyName'],
        ['activeStatus', 'activeStatus'],
        ['updatedBy', 'updatedBy'],
    ] as const) {
        if (input[field] !== undefined) {
            sets.push(`"${column}" = ?`);
            values.push(input[field]);
        }
    }
    if (sets.length > 0) {
        sets.push('"updatedAt" = (CURRENT_TIMESTAMP - CURRENT_TIMEZONE)');
        await conn.query(`UPDATE ${users} SET ${sets.join(', ')} WHERE "userId" = ?`, [...values, userId] as any[]);
    }
}

export async function getUserRoles(conn: Connection, userId: number): Promise<RoleRecord[]> {
    return (await conn.query(
        `SELECT r.* FROM ${roles} r INNER JOIN ${userRoles} ur ON ur."roleId" = r."roleId" WHERE ur."userId" = ? AND r."status" = 'ACTIVE' ORDER BY r."name"`,
        [userId],
    )) as RoleRecord[];
}

export async function assignRole(conn: Connection, userId: number, roleId: number, grantedBy: number | null): Promise<void> {
    await conn.query(`DELETE FROM ${userRoles} WHERE "userId" = ?`, [userId]);
    await conn.query(
        `INSERT INTO ${userRoles} ("userId", "roleId", "grantedBy", "createdAt") VALUES (?, ?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE))`,
        [userId, roleId, grantedBy] as any[],
    );
}

export async function assignUserStation(conn: Connection, userId: number, stationId: number): Promise<void> {
    await conn.query(`INSERT INTO ${userStations} ("userId", "stationId") VALUES (?, ?)`, [userId, stationId]);
}

export async function removeRole(conn: Connection, userId: number, roleId: number): Promise<void> {
    await conn.query(`DELETE FROM ${userRoles} WHERE "userId" = ? AND "roleId" = ?`, [userId, roleId]);
}

export async function getUserPermissions(conn: Connection, userId: number): Promise<any[]> {
    return (await conn.query(
        `SELECT DISTINCT p.* FROM ${permissions} p INNER JOIN ${rolePermissions} rp ON rp."permissionCode" = p."permissionCode" INNER JOIN ${userRoles} ur ON ur."roleId" = rp."roleId" INNER JOIN ${roles} r ON r."roleId" = ur."roleId" WHERE ur."userId" = ? AND r."status" = 'ACTIVE'`,
        [userId],
    )) as any[];
}

export async function createResetOtp(conn: Connection, userId: number, otpHash: string, expiresAtIso: string): Promise<void> {
    await conn.query(`UPDATE ${resetOtps} SET "status" = 'INVALIDATED' WHERE "userId" = ? AND "status" = 'PENDING'`, [userId]);
    await conn.query(
        `INSERT INTO ${resetOtps} ("userId", "otpHash", "createdAt", "expiresAt", "attemptCount", "status") VALUES (?, ?, (CURRENT_TIMESTAMP - CURRENT_TIMEZONE), ?, 0, 'PENDING')`,
        [userId, otpHash, expiresAtIso] as any[],
    );
}

export async function getPendingResetOtp(conn: Connection, userId: number): Promise<any | null> {
    const rows = (await conn.query(
        `SELECT * FROM ${resetOtps} WHERE "userId" = ? AND "status" = 'PENDING' AND "expiresAt" > (CURRENT_TIMESTAMP - CURRENT_TIMEZONE) ORDER BY "createdAt" DESC FETCH FIRST 1 ROW ONLY`,
        [userId],
    )) as any[];
    return rows[0] ?? null;
}

export async function getPendingResetOtpById(conn: Connection, userId: number, resetOtpId: number): Promise<any | null> {
    const rows = (await conn.query(
        `SELECT * FROM ${resetOtps} WHERE "userId" = ? AND "resetOtpId" = ? AND "status" = 'PENDING' AND "expiresAt" > (CURRENT_TIMESTAMP - CURRENT_TIMEZONE) FETCH FIRST 1 ROW ONLY`,
        [userId, resetOtpId],
    )) as any[];
    return rows[0] ?? null;
}

export async function incrementResetOtpAttempts(conn: Connection, resetOtpId: number, maxAttempts: number): Promise<void> {
    await conn.query(
        `UPDATE ${resetOtps} SET "attemptCount" = "attemptCount" + 1, "status" = CASE WHEN "attemptCount" + 1 >= ? THEN 'LOCKED' ELSE "status" END WHERE "resetOtpId" = ?`,
        [maxAttempts, resetOtpId],
    );
}

export async function consumeResetOtp(conn: Connection, resetOtpId: number): Promise<boolean> {
    const result = await conn.query(
        `UPDATE ${resetOtps} SET "status" = 'CONSUMED', "consumedAt" = (CURRENT_TIMESTAMP - CURRENT_TIMEZONE) WHERE "resetOtpId" = ? AND "status" = 'PENDING'`,
        [resetOtpId],
    );
    return Number((result as any).count ?? 0) === 1;
}

export async function updatePassword(conn: Connection, userId: number, passwordHash: string): Promise<void> {
    await conn.query(`UPDATE ${users} SET "passwordHash" = ?, "firstLogin" = 'Y' WHERE "userId" = ?`, [passwordHash, userId]);
}
