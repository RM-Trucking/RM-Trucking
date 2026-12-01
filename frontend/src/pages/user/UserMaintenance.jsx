import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Alert,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormHelperText,
  IconButton,
  InputLabel,
  InputAdornment,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { useDispatch, useSelector } from 'react-redux';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import ToggleOffIcon from '@mui/icons-material/ToggleOff';
import ToggleOnIcon from '@mui/icons-material/ToggleOn';
import VisibilityIcon from '@mui/icons-material/Visibility';
import MaintenanceEditIcon from '../../components/MaintenanceEditIcon';
import { HEADER } from '../../config';
import { getAuthorityRoleOptions, selectAuthorityRoles } from '../../redux/slices/role';
import { createUser, getCustomerOptions, getStationOptions, getUserDetails, getUsers, selectUserPage, updateUser, updateUserRow, updateUserStatus } from '../../redux/slices/userMaintenance';

const existingRolesValue = 'existing-roles';
const allStationsValue = 'all-stations';

export default function UserMaintenance() {
  const dispatch = useDispatch();
  const {
    customerOptions, customerOptionsLoading, customerOptionsError,
    stationOptions: customerStations, stationOptionsLoading, stationOptionsError,
  } = useSelector((state) => state.userMaintenance);
  const [activeTab, setActiveTab] = useState(0);
  const employeeTab = activeTab === 0;
  const roleKind = employeeTab ? 'EMPLOYEE' : 'CUSTOMER';
  const employeePage = useSelector((state) => selectUserPage(state, 'EMPLOYEE'));
  const customerPage = useSelector((state) => selectUserPage(state, 'CUSTOMER'));
  const userCounts = useSelector((state) => state.userMaintenance.userCounts);
  const { rows, totalCount, loading, error } = employeeTab ? employeePage : customerPage;
  const { options: authorityRoleOptions, loading: authorityRolesLoading, error: authorityRolesError } = useSelector((state) => selectAuthorityRoles(state, roleKind));
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const showClearSearch = Boolean(submittedSearch) && search.trim() === submittedSearch;
  const [employeePagination, setEmployeePagination] = useState({ page: 0, pageSize: 20 });
  const [customerPagination, setCustomerPagination] = useState({ page: 0, pageSize: 20 });
  const [userRefresh, setUserRefresh] = useState(0);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const activatingUser = pendingStatusChange?.nextStatus === 'Active';
  const statusUserLabel = pendingStatusChange?.userType === 'CUSTOMER' ? 'Customer' : 'Employee';
  const [statusError, setStatusError] = useState('');
  const statusRequestRef = useRef(false);
  const paginationModel = employeeTab ? employeePagination : customerPagination;
  const setPaginationModel = employeeTab ? setEmployeePagination : setCustomerPagination;
  const submitUserSearch = (event) => {
    event.preventDefault();
    setSubmittedSearch(search.trim());
    setPaginationModel((model) => ({ ...model, page: 0 }));
  };
  const clearUserSearch = () => {
    setSearch('');
    setSubmittedSearch('');
    setPaginationModel((model) => ({ ...model, page: 0 }));
  };
  useEffect(() => {
    const request = dispatch(getUsers({
      userType: roleKind,
      page: paginationModel.page + 1,
      pageSize: paginationModel.pageSize,
      search: submittedSearch || undefined,
    }));
    return () => request.abort();
  }, [dispatch, roleKind, paginationModel, userRefresh, submittedSearch]);
  const gridContainerRef = useRef(null);
  const [gridHeight, setGridHeight] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setGridHeight(entry.contentRect.height);
    });
    observer.observe(gridContainerRef.current);
    return () => observer.disconnect();
  }, []);
  // Reserve space for the header, pagination, and grid borders.
  const rowHeight = Math.max(44, Math.floor((gridHeight - 102) / paginationModel.pageSize));
  const [formOpen, setFormOpen] = useState(false);
  const [viewingUser, setViewingUser] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const viewRequestRef = useRef(null);
  useEffect(() => () => viewRequestRef.current?.abort(), []);
  const [editingRow, setEditingRow] = useState(null);
  const [formValues, setFormValues] = useState({ name: '', loginName: '', email: '', role: '' });
  const [formError, setFormError] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const savingUserRef = useRef(false);
  const creatingUser = !editingRow && !viewingUser;
  const creatingEmployee = employeeTab && creatingUser;
  const creatingCustomer = !employeeTab && creatingUser;
  const editingCustomer = !employeeTab && Boolean(editingRow);
  const choosingCustomerStations = creatingCustomer || editingCustomer;
  const editingEmployee = employeeTab && Boolean(editingRow);
  const usesApiRoles = !viewingUser;
  const formDisabled = savingUser || viewingUser;
  const customerOptionStatus = choosingCustomerStations && (
    customerOptionsLoading ? 'Loading customers…' : customerOptionsError || (customerOptions.length === 0 ? 'No customers available.' : '')
  );
  const stationOptionStatus = choosingCustomerStations && (
    !formValues.customerId ? 'Select a customer first.'
      : stationOptionsLoading ? 'Loading stations…'
      : stationOptionsError || (customerStations.length === 0 ? 'No stations available.' : '')
  );
  const availableStations = choosingCustomerStations
    ? (formValues.customerId ? customerStations : [])
    : (formValues.stationList ?? []).map((stationName) => ({ stationId: stationName, stationName }));
  const customerStationIds = choosingCustomerStations ? availableStations.map(({ stationId }) => String(stationId)) : [];
  const selectedStations = choosingCustomerStations
    ? (formValues.stationIds ?? []).filter((id) => customerStationIds.includes(id))
    : formValues.stationList ?? [];
  const allStationsSelected = customerStationIds.length > 0 && customerStationIds.every((id) => selectedStations.includes(id));
  const availableCustomers = editingCustomer && editingRow.customerId != null
    && !customerOptions.some(({ customerId }) => String(customerId) === String(editingRow.customerId))
    ? [...customerOptions, { customerId: editingRow.customerId, customerName: editingRow.customerName ?? editingRow.name }]
    : customerOptions;
  const apiRoleOptions = authorityRoleOptions.filter(({ id }) => Number.isSafeInteger(Number(id)) && Number(id) > 0);
  const existingRoleIds = editingRow?.roleIds ?? [];
  if (editingRow && (existingRoleIds.length !== 1 || !apiRoleOptions.some(({ id }) => Number(id) === existingRoleIds[0]))) {
    apiRoleOptions.unshift({
      id: existingRoleIds.length === 1 ? existingRoleIds[0] : existingRolesValue,
      role: editingRow.role || 'No role assigned',
    });
  }
  const roleOptions = usesApiRoles
    ? apiRoleOptions
    : [formValues.role].filter(Boolean).map((role) => ({ id: role, role }));
  const selectedRole = roleOptions.find(({ id }) => String(id) === formValues.role);
  const roleOptionStatus = usesApiRoles && (
    authorityRolesLoading ? 'Loading roles…' : authorityRolesError || (roleOptions.length === 0 ? 'No roles available.' : '')
  );

  const openNewForm = () => {
    dispatch(getAuthorityRoleOptions(roleKind));
    if (!employeeTab) dispatch(getCustomerOptions());
    setEditingRow(null);
    setViewingUser(false);
    setFormValues(activeTab === 0
      ? { name: '', loginName: '', email: '', role: '' }
      : { name: '', companyName: '', customerId: '', stationIds: [], loginName: '', email: '', role: '' });
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (row) => {
    dispatch(getAuthorityRoleOptions(roleKind));
    if (!employeeTab) {
      dispatch(getCustomerOptions());
      if (row.customerId != null) dispatch(getStationOptions(String(row.customerId)));
    }
    setEditingRow(row);
    setViewingUser(false);
    setFormValues(activeTab === 0
      ? {
          name: row.name,
          loginName: row.loginName,
          email: row.email || '',
          role: row.roleIds?.length === 1 ? String(row.roleIds[0]) : existingRolesValue,
        }
      : {
          name: row.customerName ?? row.name,
          companyName: row.companyName || '',
          customerId: row.customerId == null ? '' : String(row.customerId),
          stationIds: row.stations?.map(({ stationId }) => String(stationId)) ?? [],
          loginName: row.loginName,
          email: row.email || '',
          role: row.roleIds?.length === 1 ? String(row.roleIds[0]) : existingRolesValue,
        });
    setFormError('');
    setFormOpen(true);
  };

  const openViewForm = async (row) => {
    viewRequestRef.current?.abort();
    setEditingRow(null);
    setViewingUser(true);
    setViewLoading(true);
    setFormError('');
    setFormOpen(true);
    const request = dispatch(getUserDetails(row.id));
    viewRequestRef.current = request;
    try {
      const user = await request.unwrap();
      if (viewRequestRef.current !== request) return;
      setFormValues({
        name: (employeeTab ? user.userName : user.customerName ?? user.userName) ?? '',
        loginName: user.loginUserName ?? '',
        email: user.email ?? '',
        role: user.roles?.map(({ roleName, name }) => roleName ?? name).filter(Boolean).join(', ') ?? '',
        companyName: user.companyName ?? '',
        stationList: [...new Set(user.stations?.map(({ stationName }) => stationName).filter(Boolean))],
      });
    } catch (error) {
      if (viewRequestRef.current === request) setFormError(error?.message || 'Unable to load user details.');
    } finally {
      if (viewRequestRef.current === request) {
        viewRequestRef.current = null;
        setViewLoading(false);
      }
    }
  };

  const closeForm = () => {
    if (savingUserRef.current) return;
    viewRequestRef.current?.abort();
    viewRequestRef.current = null;
    setFormOpen(false);
  };

  const saveUser = async (event) => {
    event.preventDefault();
    if (viewingUser || savingUserRef.current) return;
    if (choosingCustomerStations && (customerOptionStatus || stationOptionStatus || selectedStations.length === 0)) return;
    if (roleOptionStatus || !selectedRole) return;
    savingUserRef.current = true;
    setSavingUser(true);
    setFormError('');
    try {
      const user = {
        userName: (editingCustomer ? editingRow.name : formValues.name).trim(),
        email: formValues.email.trim(),
        userType: roleKind,
        roleIds: selectedRole.id === existingRolesValue ? existingRoleIds : [Number(selectedRole.id)],
        ...(choosingCustomerStations && {
          customerId: Number(formValues.customerId),
          stationIds: selectedStations.map(Number),
          companyName: formValues.companyName.trim(),
        }),
      };
      await dispatch(editingRow ? updateUser(editingRow.id, user) : createUser({
        ...user,
        loginUserName: formValues.loginName.trim(),
      }));
      setUserRefresh((count) => count + 1);
      setFormOpen(false);
    } catch (error) {
      setFormError(error?.message || (editingRow ? 'Unable to update user.' : 'Unable to create user.'));
    } finally {
      savingUserRef.current = false;
      setSavingUser(false);
    }
  };

  const confirmStatusChange = async () => {
    if (!pendingStatusChange || statusRequestRef.current) return;
    const { id, userType, nextStatus } = pendingStatusChange;
    statusRequestRef.current = true;
    setUpdatingStatus(true);
    setStatusError('');
    try {
      await dispatch(updateUserStatus(id, nextStatus === 'Active' ? 'Y' : 'N'));
      dispatch(updateUserRow({ userType, changes: { id, status: nextStatus } }));
      setPendingStatusChange(null);
      setUserRefresh((count) => count + 1);
    } catch (error) {
      setStatusError(error.message);
    } finally {
      statusRequestRef.current = false;
      setUpdatingStatus(false);
    }
  };

  const toggleStatus = (row) => {
    const nextStatus = row.status === 'Active' ? 'Inactive' : 'Active';
    setStatusError('');
    setPendingStatusChange({ id: row.id, name: row.name, userType: roleKind, nextStatus });
  };

  const cancelStatusChange = () => {
    if (statusRequestRef.current) return;
    setPendingStatusChange(null);
    setStatusError('');
  };

  const columns = [
    { field: 'name', headerName: activeTab === 0 ? 'Employee Name' : 'Customer Name', minWidth: 0, flex: 0.9, filterable: false },
    { field: 'loginName', headerName: 'Login Name', minWidth: 0, flex: 1, filterable: false },
    { field: 'role', headerName: 'Role', minWidth: 0, flex: 1, filterable: false },
    { field: 'createdDate', headerName: 'Created Date', minWidth: 0, flex: 1.1, filterable: false },
    { field: 'createdBy', headerName: 'Created By', minWidth: 0, flex: 0.8, filterable: false },
    { field: 'updatedAt', headerName: 'Updated At', minWidth: 0, flex: 1.1, filterable: false },
    { field: 'updatedBy', headerName: 'Updated By', minWidth: 0, flex: 0.8, filterable: false },
    {
      field: 'status',
      headerName: 'Status',
      minWidth: 72,
      flex: 0.7,
      filterable: false,
      renderCell: ({ value }) => (
        <Chip
          label={value}
          size="small"
          sx={{
            minWidth: 68,
            height: 24,
            color: '#fff',
            fontSize: 12,
            bgcolor: value === 'Active' ? '#58ae6b' : '#ee7777',
          }}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      headerAlign: 'center',
      align: 'center',
      minWidth: 90,
      flex: 0.8,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="center"
          sx={{ height: '100%', '& .MuiIconButton-root': { color: '#b51f24' }, '& .MuiSvgIcon-root': { fontSize: 20 } }}
        >
          <Tooltip title="View details">
            <IconButton size="small" aria-label={`View ${row.name}`} onClick={() => openViewForm(row)}>
              <VisibilityIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit ${row.name}`} onClick={() => openEditForm(row)}>
              <MaintenanceEditIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title={row.status === 'Active' ? 'Deactivate' : 'Activate'}>
            <span><IconButton size="small" disabled={updatingStatus} aria-label={`Toggle status for ${row.name}`} onClick={() => toggleStatus(row)}>
              {row.status === 'Active'
                ? <ToggleOnIcon sx={{ color: '#58ae6b' }} />
                : <ToggleOffIcon sx={{ color: '#ee7777' }} />}
            </IconButton></span>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  return (
    <Box sx={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', height: `calc(100dvh - ${HEADER.H_DASHBOARD_DESKTOP + 8}px)`, minHeight: 360, px: { xs: 1.5, sm: 2.5 }, pt: 2, pb: 1, width: '100%', minWidth: 0, maxWidth: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3, gap: 1, flexWrap: 'wrap', flexShrink: 0 }}>
        <Typography variant="subtitle1" sx={{ fontSize: 16, fontWeight: 700, color: '#222' }}>
          User Maintenance
        </Typography>
        <Button
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          onClick={openNewForm}
          sx={{ flexShrink: 0, bgcolor: '#b51f24', textTransform: 'none', fontSize: 11, '&:hover': { bgcolor: '#95191d' } }}
        >
          {activeTab === 0 ? 'New Employee' : 'New Customer'}
        </Button>
      </Stack>

      <Stack
        direction={{ xs: 'column-reverse', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        sx={{ borderBottom: '1px solid #e4e4e4', minHeight: 40, mb: 1, flexShrink: 0 }}
      >
        <Tabs
          value={activeTab}
          onChange={(_, value) => {
            setActiveTab(value);
            setSearch('');
            setSubmittedSearch('');
            (value === 0 ? setEmployeePagination : setCustomerPagination)((model) => ({ ...model, page: 0 }));
          }}
          aria-label="User type"
          sx={{ minHeight: 38, '& .MuiTab-root': { minHeight: 38, px: 1, textTransform: 'none', fontSize: 12, color: '#777' }, '& .Mui-selected': { color: '#222' }, '& .MuiTabs-indicator': { bgcolor: '#b51f24', height: 2 } }}
        >
          <Tab label={`Employee (${userCounts.EMPLOYEE ?? employeePage.totalCount})`} />
          <Tab label={`Customer (${userCounts.CUSTOMER ?? customerPage.totalCount})`} />
        </Tabs>

        <Stack component="form" onSubmit={submitUserSearch} direction="row" justifyContent="flex-end" alignItems="center" sx={{ pb: { xs: 1, sm: 0 }, width: { xs: '100%', sm: 'auto' }, minWidth: 0 }}>
          <TextField
            size="small"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search"
            aria-label="Search users"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    type={showClearSearch ? 'button' : 'submit'}
                    size="small"
                    aria-label={showClearSearch ? 'Clear user search' : 'Submit user search'}
                    onClick={showClearSearch ? clearUserSearch : undefined}
                    edge="end"
                  >
                    {showClearSearch ? <CloseIcon sx={{ fontSize: 17 }} /> : <SearchIcon sx={{ fontSize: 17 }} />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{ width: { xs: '100%', sm: 250 }, minWidth: 0, '& .MuiInputBase-root': { height: 36, fontSize: 14 } }}
          />
        </Stack>
      </Stack>

      <Box ref={gridContainerRef} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, width: '100%', minWidth: 0, mt: 2 }}>
        {error && (
          <Alert severity="error" action={<Button color="inherit" onClick={() => setUserRefresh((count) => count + 1)}>Retry</Button>}>
            {error}
          </Alert>
        )}
        <DataGrid
          key={activeTab}
          rows={rows}
          columns={columns}
          rowHeight={rowHeight}
          columnHeaderHeight={46}
          paginationModel={paginationModel}
          paginationMode="server"
          rowCount={totalCount}
          loading={loading}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[10, 20, 25, 50]}
          disableRowSelectionOnClick
          hideFooterSelectedRowCount
          localeText={{
            noRowsLabel: 'No users found',
            MuiTablePagination: { labelRowsPerPage: 'Items per page:' },
          }}
          sx={{
            width: '100%',
            minWidth: 0,
            fontSize: 14,
            '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 600 },
            '& .MuiDataGrid-footerContainer': { minHeight: 52, maxHeight: 52 },
            '& .MuiDataGrid-cell': { px: 0.75 },
            '& .MuiDataGrid-columnHeader': { px: 0.75 },
          }}
        />
      </Box>

      <Dialog
        open={Boolean(pendingStatusChange)}
        onClose={cancelStatusChange}
        aria-labelledby="user-status-title"
        aria-describedby="user-status-description"
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle id="user-status-title">{activatingUser ? 'Activate' : 'Deactivate'} {statusUserLabel}</DialogTitle>
        <DialogContent>
          <Typography id="user-status-description">
            Are you sure you want to make <strong>{pendingStatusChange?.name}</strong> {activatingUser ? 'active' : 'inactive'}?
          </Typography>
          {statusError && <Alert severity="error" sx={{ mt: 2 }}>{statusError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelStatusChange} disabled={updatingStatus} autoFocus>No</Button>
          <Button
            variant="contained"
            color={activatingUser ? 'primary' : 'error'}
            disabled={updatingStatus}
            onClick={confirmStatusChange}
          >
            {updatingStatus ? 'Updating…' : 'Yes'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={formOpen}
        onClose={closeForm}
        maxWidth={false}
        PaperProps={{
          sx: {
            width: 'min(1100px, calc(100vw - 32px))',
            minHeight: activeTab === 0 ? 'min(320px, calc(100dvh - 32px))' : 'min(560px, calc(100dvh - 32px))',
            maxHeight: 'calc(100dvh - 32px)',
            m: 2,
            borderRadius: 0.5,
          },
        }}
      >
        <Box component="form" onSubmit={saveUser} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <DialogTitle sx={{ px: 3, py: 2, flexShrink: 0, fontSize: 20, fontWeight: 700 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ gap: 2, flexWrap: 'wrap' }}>
              <span>{viewingUser ? 'View' : editingRow ? 'Edit' : 'New'} {employeeTab ? 'Employee' : 'Customer'}</span>
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={closeForm}
                  disabled={savingUser}
                  sx={{ minWidth: 80, py: 0.75, px: 2, color: '#333', borderColor: '#aaa', fontSize: 14, textTransform: 'none' }}
                >
                  {viewingUser ? 'Close' : 'Cancel'}
                </Button>
                {!viewingUser && <Button
                  size="small"
                  type="submit"
                  variant="contained"
                  disabled={savingUser || Boolean(roleOptionStatus || customerOptionStatus || stationOptionStatus)}
                  sx={{ minWidth: 80, py: 0.75, px: 2, bgcolor: '#b51f24', fontSize: 14, textTransform: 'none', '&:hover': { bgcolor: '#95191d' } }}
                >
                  {savingUser ? (editingRow ? 'Saving…' : 'Adding…') : editingRow ? 'Save' : 'Add'}
                </Button>}
              </Stack>
            </Stack>
          </DialogTitle>
          <DialogContent
            sx={{
              px: 3, pt: '16px !important', pb: 3, flex: 1, minHeight: 0, overflowY: 'auto',
              ...(viewingUser && {
                '& .MuiInputLabel-root.Mui-disabled, & .MuiInputBase-input.Mui-disabled': {
                  color: '#000',
                  WebkitTextFillColor: '#000',
                },
              }),
            }}
          >
            {viewingUser && viewLoading && <Typography role="status">Loading user details…</Typography>}
            {!(viewingUser && (viewLoading || formError)) && (employeeTab ? (
              <Box
                component="fieldset"
                sx={{ m: 0, minWidth: 0, px: 2, pt: 2, pb: 3, border: '1px solid #999', borderRadius: 1 }}
              >
                <Typography component="legend" sx={{ px: 0.5, fontSize: 16, fontWeight: 600 }}>
                  Employee Details
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                    columnGap: 3.25,
                    rowGap: 2,
                    alignItems: 'end',
                    pt: 0.5,
                  }}
                >
                  <TextField
                    label="Employee Name"
                    required
                    disabled={formDisabled}
                    variant="standard"
                    size="small"
                    value={formValues.name}
                    onChange={(event) => setFormValues({ ...formValues, name: event.target.value })}
                    InputLabelProps={{ shrink: true }}
                    sx={{ '& .MuiInputLabel-root': { fontSize: 14 }, '& .MuiInputBase-input': { fontSize: 16, py: 1 } }}
                  />
                  <TextField
                    label="Login Employee Name"
                    required
                    disabled={formDisabled || editingEmployee}
                    variant="standard"
                    size="small"
                    value={formValues.loginName}
                    onChange={(event) => setFormValues({ ...formValues, loginName: event.target.value })}
                    InputLabelProps={{ shrink: true }}
                    sx={{ '& .MuiInputLabel-root': { fontSize: 14 }, '& .MuiInputBase-input': { fontSize: 16, py: 1 } }}
                  />
                  <TextField
                    label="Employee Email ID"
                    type="email"
                    required={creatingEmployee || editingEmployee}
                    disabled={formDisabled}
                    variant="standard"
                    size="small"
                    value={formValues.email}
                    onChange={(event) => setFormValues({ ...formValues, email: event.target.value })}
                    InputLabelProps={{ shrink: true }}
                    sx={{ '& .MuiInputLabel-root': { fontSize: 14 }, '& .MuiInputBase-input': { fontSize: 16, py: 1 } }}
                  />
                  <FormControl
                    required
                    variant="standard"
                    size="small"
                    disabled={formDisabled || Boolean(roleOptionStatus)}
                    error={usesApiRoles && Boolean(authorityRolesError)}
                  >
                    <InputLabel sx={{ fontSize: 14 }}>Role</InputLabel>
                    <Select
                      value={formValues.role}
                      onChange={(event) => setFormValues({ ...formValues, role: event.target.value })}
                      sx={{ fontSize: 16, minHeight: 36 }}
                    >
                      {roleOptions.map(({ id, role }) => (
                        <MenuItem key={id} value={String(id)}>{role}</MenuItem>
                      ))}
                    </Select>
                    {roleOptionStatus && <FormHelperText>{roleOptionStatus}</FormHelperText>}
                  </FormControl>
                </Box>
              </Box>
            ) : (
              <Stack spacing={2.5}>
                <Box
                  component="fieldset"
                  sx={{ m: 0, minWidth: 0, px: 2, pt: 2, pb: 3, border: '1px solid #999', borderRadius: 1 }}
                >
                  <Typography component="legend" sx={{ px: 0.5, fontSize: 16, fontWeight: 600 }}>
                    Customer Details
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                      columnGap: 3.25,
                      rowGap: 2,
                      alignItems: 'start',
                      pt: 0.5,
                    }}
                  >
                    <FormControl
                      required
                      variant="standard"
                      size="small"
                      disabled={formDisabled || Boolean(customerOptionStatus)}
                      error={choosingCustomerStations && Boolean(customerOptionsError)}
                    >
                      <InputLabel sx={{ fontSize: 14 }}>Customer Name</InputLabel>
                      <Select
                        value={choosingCustomerStations ? formValues.customerId : formValues.name}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (choosingCustomerStations) {
                            const customer = availableCustomers.find(({ customerId }) => String(customerId) === value);
                            if (customer) {
                              dispatch(getStationOptions(value));
                              setFormValues({ ...formValues, customerId: value, name: customer.customerName, stationIds: [] });
                            }
                          }
                        }}
                        sx={{ fontSize: 16, minHeight: 36 }}
                      >
                        {choosingCustomerStations
                          ? availableCustomers.map(({ customerId, customerName }) => (
                              <MenuItem key={customerId} value={String(customerId)}>{customerName}</MenuItem>
                            ))
                          : [formValues.name].filter(Boolean).map((name) => (
                              <MenuItem key={name} value={name}>{name}</MenuItem>
                            ))}
                      </Select>
                      {customerOptionStatus && <FormHelperText>{customerOptionStatus}</FormHelperText>}
                    </FormControl>
                    <FormControl
                      required
                      variant="standard"
                      size="small"
                      disabled={formDisabled || Boolean(stationOptionStatus)}
                      error={choosingCustomerStations && Boolean(formValues.customerId && stationOptionsError)}
                    >
                      <InputLabel sx={{ fontSize: 14 }}>Station List</InputLabel>
                      <Select
                        multiple
                        value={selectedStations}
                        onChange={(event) => {
                          const field = choosingCustomerStations ? 'stationIds' : 'stationList';
                          const selected = event.target.value;
                          const nextStations = choosingCustomerStations && selected.includes(allStationsValue)
                            ? (allStationsSelected ? [] : customerStationIds)
                            : selected;
                          setFormValues({ ...formValues, [field]: nextStations });
                        }}
                        renderValue={(selected) => allStationsSelected ? 'All' : availableStations
                          .filter(({ stationId }) => selected.includes(String(stationId)))
                          .map(({ stationName }) => stationName)
                          .join(', ')}
                        sx={{ fontSize: 16, minHeight: 36 }}
                      >
                        {choosingCustomerStations && !stationOptionStatus && customerStationIds.length > 0 && (
                          <MenuItem value={allStationsValue} dense>
                            <Checkbox
                              size="small"
                              checked={allStationsSelected}
                              indeterminate={!allStationsSelected && selectedStations.length > 0}
                              sx={{ p: 0.25, mr: 0.5 }}
                            />
                            <ListItemText primary="All" primaryTypographyProps={{ fontSize: 16 }} />
                          </MenuItem>
                        )}
                        {availableStations.map(({ stationId, stationName }) => (
                          <MenuItem key={stationId} value={String(stationId)} dense>
                            <Checkbox size="small" checked={selectedStations.includes(String(stationId))} sx={{ p: 0.25, mr: 0.5 }} />
                            <ListItemText primary={stationName} primaryTypographyProps={{ fontSize: 16 }} />
                          </MenuItem>
                        ))}
                      </Select>
                      {stationOptionStatus && <FormHelperText>{stationOptionStatus}</FormHelperText>}
                    </FormControl>
                    <TextField
                      label="Customer Email ID"
                      required
                      disabled={formDisabled}
                      type="email"
                      variant="standard"
                      size="small"
                      value={formValues.email}
                      onChange={(event) => {
                        const email = event.target.value;
                        setFormValues((values) => ({ ...values, email }));
                      }}
                      InputLabelProps={{ shrink: true }}
                      sx={{ '& .MuiInputLabel-root': { fontSize: 14 }, '& .MuiInputBase-input': { fontSize: 16, py: 1, height: 36, boxSizing: 'border-box' } }}
                    />
                    <TextField
                      label="Customer Username"
                      required
                      disabled={formDisabled || editingCustomer}
                      variant="standard"
                      size="small"
                      value={formValues.loginName}
                      onChange={(event) => setFormValues({ ...formValues, loginName: event.target.value })}
                      InputLabelProps={{ shrink: true }}
                      sx={{ '& .MuiInputLabel-root': { fontSize: 14 }, '& .MuiInputBase-input': { fontSize: 16, py: 1, height: 36, boxSizing: 'border-box' } }}
                    />
                    <FormControl
                      required
                      variant="standard"
                      size="small"
                      disabled={formDisabled || Boolean(roleOptionStatus)}
                      error={usesApiRoles && Boolean(authorityRolesError)}
                    >
                      <InputLabel sx={{ fontSize: 14 }}>Role</InputLabel>
                      <Select
                        value={formValues.role}
                        onChange={(event) => setFormValues({ ...formValues, role: event.target.value })}
                        sx={{ fontSize: 16, minHeight: 36 }}
                      >
                        {roleOptions.map(({ id, role }) => (
                          <MenuItem key={id} value={String(id)}>{role}</MenuItem>
                        ))}
                      </Select>
                      {roleOptionStatus && <FormHelperText>{roleOptionStatus}</FormHelperText>}
                    </FormControl>
                    <TextField
                      label="Company Name"
                      disabled={formDisabled}
                      variant="standard"
                      size="small"
                      value={formValues.companyName || ''}
                      onChange={(event) => setFormValues({ ...formValues, companyName: event.target.value })}
                      InputLabelProps={{ shrink: true }}
                      sx={{ '& .MuiInputLabel-root': { fontSize: 14 }, '& .MuiInputBase-input': { fontSize: 16, py: 1, height: 36, boxSizing: 'border-box' } }}
                    />
                  </Box>
                </Box>
              </Stack>
            ))}
            {formError && <Typography role="alert" sx={{ mt: 1, color: 'error.main', fontSize: 14 }}>{formError}</Typography>}
          </DialogContent>
        </Box>
      </Dialog>

    </Box>
  );
}
