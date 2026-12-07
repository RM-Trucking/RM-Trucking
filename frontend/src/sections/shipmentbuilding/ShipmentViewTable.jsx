import PropTypes from 'prop-types';
import React from 'react';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Box, Stack, Typography, Button, Dialog,
    DialogContent, Tooltip, Divider, IconButton, Chip, Snackbar, Alert,
    MenuItem, FormControlLabel, Checkbox, FormControl, InputLabel, Select
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { useGridApiRef } from '@mui/x-data-grid';
import AddIcon from '@mui/icons-material/Add';
import { useDispatch, useSelector } from '../../redux/store';
import CustomNoRowsOverlay from '../shared/CustomNoRowsOverlay';
import Iconify from '../../components/iconify';
import MenuPopover from '../../components/menu-popover';
import { setTableBeingViewed } from '../../redux/slices/customer';
import { getNotesData, postNote } from '../../redux/slices/note';
import StyledTextField from '../shared/StyledTextField';
import convertLocalToET from '../../utils/timeConversion';
import {
    getShipmentBuildData, setError, setOperationalMessage as setShipmentBuildOperationalMessage, setSelectedShipmentBuildObj, setSelectedShipments,
    setSelectedShipmentObjects,
    setSelectedDelRowObj, setSelectedDelName,
} from '../../redux/slices/shipmentbuilding';
import {
    setOperationalMessage,
} from '../../redux/slices/shipment';
import { PATH_DASHBOARD } from '../../routes/paths';
import ShipmentDelSubmitDialog from './ShipmentDelSubmitDilog';
import {
    getPickupAccessorials,
} from '../../redux/slices/shipment';

ShipmentViewTable.PropTypes = {

};

export default function ShipmentViewTable({ watchedConsolidateFlag, control, setValue, getValues }) {
    const dispatch = useDispatch();
    const location = useLocation();
    const navigate = useNavigate();
    const apiRef = useGridApiRef();
    const isLoading = useSelector((state) => state?.shipmentbuildingdata?.isLoading);
    const shipmentViewData = useSelector((state) => state?.shipmentbuildingdata?.shipmentViewData);
    const pagination = useSelector((state) => state?.shipmentbuildingdata?.shipmentBuildPagination);
    const operationalMessage = useSelector((state) => state?.shipmentdata?.operationalMessage);
    const shipmentSuccess = useSelector((state) => state?.shipmentdata?.shipmentSuccess);
    const shipmentBuildSearchStr = useSelector((state) => state?.shipmentbuildingdata?.shipmentBuildSearchStr);
    const error = useSelector((state) => state?.shipmentbuildingdata?.error);
    const carrierList = useSelector((state) => state?.shipmentbuildingdata?.carrierList);
    const selectedDelName = useSelector((state) => state?.shipmentbuildingdata?.selectedDelName);
    const selectedShipments = useSelector((state) => state?.shipmentbuildingdata?.selectedShipments);
    const isShipmentListLoading = useSelector(
        (state) => state?.shipmentbuildingdata?.isShipmentListLoading
    );
    // pagination model
    const [paginationModel, setPaginationModel] = useState({
        page: 0,
        pageSize: 10,
    });
    const [shipmentSuccessFlag, setShipmentSuccessFlag] = useState(false);
    const [shipmentViewTableData, setShipmentViewTableData] = useState([]);
    const [openPopover, setOpenPopover] = useState(false);
    const [anchorEl, setAnchorEl] = useState(null);
    // snackbar
    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');
    const [delCheckedRowIds, setDelCheckedRowIds] = useState([]);
    const [selectedRowIds, setSelectedRowIds] = useState([]);
    const [delSubmitModalOpen, setDelSubmitModalOpen] = useState(false);
    const [actionType, setActionType] = useState('');


    const handleUserMenu = (event) => {
        setOpenPopover(true);
        setAnchorEl(event?.currentTarget);
    }
    const handleClosePopover = () => {
        setOpenPopover(false);
        setAnchorEl(null);
    };
    const handleClickedItem = async (event) => {
        if (event?.target?.id === 'delete') {
            // Handle delete action
        }
        setOpenPopover(false);
        setAnchorEl(null);
    }
    // Toggles a row ID inside the "Del" tracking state array
    const handleDelCheckboxChange = (rowId, isChecked) => {
        if (isChecked) {
            // 1. Add to Del checkbox state
            setDelCheckedRowIds((prev) => [...prev, rowId]);

            // 2. Clear this row ID from the standard row selection state array immediately
            setSelectedRowIds((prev) => {
                const currentSelected = Array.isArray(prev) ? prev : [];
                return currentSelected.filter((id) => id !== rowId);
            });
        } else {
            // If unchecked, simply remove it from the Del state array
            setDelCheckedRowIds((prev) => prev.filter((id) => id !== rowId));
        }
    };
    const handleCarrierChange = (rowId, newCarrierId) => {
        // Update the carrierId for the specific row in shipmentViewTableData
        const newCarrier = carrierList.find(item => item.carrierId === newCarrierId) || {};
        dispatch(setSelectedDelName(newCarrier));
        setShipmentViewTableData((prevData) =>
            (prevData || []).map((row) =>
                // 💡 THE FIX: Check against shipmentId to match your getRowId configuration
                row?.shipmentId === rowId ? { ...row, carrierId: newCarrierId } : row
            )
        );
    };


    const shipmentColumns = [
        {
            field: 'customSelection',
            headerName: '',
            width: 50,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            // Optional: Re-use your existing selection styling classes
            cellClassName: 'MuiDataGrid-cellCheckbox',
            headerClassName: 'MuiDataGrid-columnHeaderCheckbox',
            renderCell: (params) => {
                // 1. Determine if this specific row is selected based on your array [1160, 1161]
                const isChecked = Array.isArray(selectedShipments) &&
                    selectedShipments.map(id => Number(id)).includes(Number(params.id));

                const isSelectable = !delCheckedRowIds.map(id => Number(id)).includes(Number(params.id));

                return (
                    <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!isSelectable || !watchedConsolidateFlag}
                        style={{
                            transform: 'scale(1.2)',
                            cursor: isSelectable && watchedConsolidateFlag ? 'pointer' : 'not-allowed',
                            accentColor: 'rgba(0, 25, 76, 1)', // Matches your existing branding color
                            marginLeft: '20px'
                        }}
                        onChange={(e) => {
                            const checked = e.target.checked;
                            const targetId = Number(params.id);

                            let updatedShipments = Array.isArray(selectedShipments)
                                ? [...selectedShipments].map(id => Number(id))
                                : [];

                            if (checked) {
                                if (!updatedShipments.includes(targetId)) {
                                    updatedShipments.push(targetId);
                                }
                            } else {
                                updatedShipments = updatedShipments.filter(id => id !== targetId);
                            }

                            // 2. Safely sync your primitive numerical IDs back to states
                            setSelectedRowIds(updatedShipments);
                            dispatch(setSelectedShipments(updatedShipments));

                            // 3. Clear from deletion tracking if checked
                            if (checked) {
                                setDelCheckedRowIds((prev) => {
                                    const currentDelIds = Array.isArray(prev) ? prev : [];
                                    return currentDelIds.map(id => Number(id)).filter(id => id !== targetId);
                                });
                            }
                        }}
                    />
                );
            },
        },
        {
            field: "shipmentPRONo",
            headerName: "Shipment PRO",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
            renderCell: (params) => {
                const element = (
                    <Typography
                        variant='normal'
                        sx={{
                            p: 2,
                            color: '#AA2222',            // Applies the dark red/amber tone
                            textDecoration: 'underline'  // Underlines the text
                        }}
                    >
                        {params?.row?.shipmentPRONo}
                    </Typography>

                );
                return element;
            },
        },
        // {
        //     field: "isShipperAirline",
        //     headerName: "Shipper airline",
        //     minWidth: 200,
        //     flex: 1,
        //     filterable: false,
        //     sortable: false,
        //     renderCell: (params) => {
        //         const element = (
        //             <Typography
        //                 variant='normal'
        //                 sx={{
        //                     p: 2,
        //                     color: '#AA2222',            // Applies the dark red/amber tone
        //                     textDecoration: 'underline'  // Underlines the text
        //                 }}
        //             >
        //                 {params?.row?.isShipperAirline ? 'Yes' : 'No'}
        //             </Typography>

        //         );
        //         return element;
        //     },
        // },
        // {
        //     field: "isConsigneeAirline",
        //     headerName: "Consignee airline",
        //     minWidth: 200,
        //     flex: 1,
        //     filterable: false,
        //     sortable: false,
        //     renderCell: (params) => {
        //         const element = (
        //             <Typography
        //                 variant='normal'
        //                 sx={{
        //                     p: 2,
        //                     color: '#AA2222',            // Applies the dark red/amber tone
        //                     textDecoration: 'underline'  // Underlines the text
        //                 }}
        //             >
        //                 {params?.row?.isConsigneeAirline ? 'Yes' : 'No'}
        //             </Typography>

        //         );
        //         return element;
        //     },
        // },
        {
            field: "customerName",
            headerName: "Customer Name",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
        },
        {
            field: "origin",
            headerName: "Origin",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
        },
        {
            field: "destination",
            headerName: "Destination",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
        },
        {
            field: "serviceLevel",
            headerName: "Service Level",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
        },
        {
            field: "pickupAgent",
            headerName: "Pickup Agent",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
        },
        {
            field: "pickupRouting",
            headerName: "Pickup Routing",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
            renderCell: (params) => {
                const element = (
                    <IconButton >
                        <Iconify icon={(params?.row?.pickupRouting.toLowerCase() === 'pending') ? "majesticons:clock" : "ep:success-filled"} sx={{ color: params.row.pickupRouting?.toLowerCase() === 'pending' ? 'rgba(230, 181, 4, 1)' : params.row.pickupRouting?.toLowerCase() === 'success' ? 'rgba(92, 172, 105, 1)' : '', pointerEvents: 'none' }} />
                    </IconButton>

                );
                return element;
            },
        },
        {
            field: "linehaulRouting",
            headerName: "Linehaul Routing",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
            renderCell: (params) => {
                const element = (
                    <IconButton >
                        <Iconify icon={(params?.row?.linehaulRouting.toLowerCase() === 'pending') ? "majesticons:clock" : "ep:success-filled"} sx={{ color: params.row.linehaulRouting?.toLowerCase() === 'pending' ? 'rgba(230, 181, 4, 1)' : params.row.linehaulRouting?.toLowerCase() === 'success' ? 'rgba(92, 172, 105, 1)' : '', pointerEvents: 'none' }} />
                    </IconButton>

                );
                return element;
            },
        },
        {
            field: "deliveryRouting",
            headerName: "Delivery Routing",
            minWidth: 200,
            flex: 1,
            filterable: false,
            sortable: false,
            renderCell: (params) => {
                const element = (
                    <IconButton >
                        <Iconify icon={(params?.row?.deliveryRouting.toLowerCase() === 'pending') ? "majesticons:clock" : "ep:success-filled"} sx={{ color: params.row.deliveryRouting?.toLowerCase() === 'pending' ? 'rgba(230, 181, 4, 1)' : params.row.deliveryRouting?.toLowerCase() === 'success' ? 'rgba(92, 172, 105, 1)' : '', pointerEvents: 'none' }} />
                    </IconButton>

                );
                return element;
            },
        },
        {
            field: "status",
            headerName: "Status",
            minWidth: 300,
            filterable: false,
            sortable: false,
            renderCell: (params) => {
                // 1. Safe extraction with fallback to empty string
                const rawStatus = params?.row?.status || "";

                // 2. Replace all underscores with spaces
                const cleanStatus = rawStatus.replaceAll('_', ' ');

                const element = (
                    <Box>
                        {/* 3. Display the cleaned string natively */}
                        <Chip label={cleanStatus} sx={{ backgroundColor: 'rgba(92, 172, 105, 1)' }} />
                    </Box>
                );
                return element;
            },
        },
        {
            field: "actions",
            headerName: "Actions",
            width: 150,
            sortable: false,
            filterable: false,
            renderCell: (params) => {
                // Safe access to your underlying row data if needed
                const rowId = params.id;
                // Check current states
                const isDelChecked = delCheckedRowIds.includes(rowId);
                // Force row selection to be false if Del is active for mutual exclusivity
                const isRowSelected = !isDelChecked && selectedRowIds.includes(rowId);
                const currentCarrier = params?.row?.carrierId || '';

                return (
                    <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
                        <Tooltip title={'View'} arrow sx={{ mr: 1 }}>
                            <IconButton disabled={isShipmentListLoading} onClick={() => {
                                dispatch(setSelectedShipmentBuildObj(params?.row?.rowDetails));
                                navigate(PATH_DASHBOARD.shipmentBuilding.shipmentView);
                            }}>
                                <Iconify icon="carbon:view-filled" sx={{ color: '#000', pointerEvents: 'none' }} />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title={'Edit'} arrow sx={{ mr: 1 }}>
                            <IconButton disabled={isShipmentListLoading} onClick={() => {
                                dispatch(setSelectedShipmentBuildObj(params?.row?.rowDetails));
                                navigate(PATH_DASHBOARD.shipmentBuilding.shipmentEdit);
                            }}>
                                <Iconify icon="tabler:edit" sx={{ color: '#000', pointerEvents: 'none' }} />
                            </IconButton>
                        </Tooltip>

                        {/* <IconButton disabled={isLoading} sx={{ mr: 1 }} onClick={(e) => handleUserMenu(e, rowId)}>
                            <Iconify icon="qlementine-icons:menu-dots-16" sx={{ color: '#000', cursor: "pointer" }} />
                        </IconButton> */}

                        {/* Checkbox with Del Label */}
                        {/* <FormControlLabel
                            control={
                                <Checkbox
                                    size="small"
                                    checked={isDelChecked}
                                    sx={{
                                        color: 'rgba(0, 25, 76, 1)',
                                        '&.Mui-checked': { color: 'rgba(0, 25, 76, 1)' }
                                    }}
                                    onChange={(event) => {
                                        handleDelCheckboxChange(rowId, event.target.checked);
                                    }}
                                />
                            }
                            label={
                                <Typography
                                    onClick={(e) => e.preventDefault()} // 👈 Prevents the text click from toggling the checkbox
                                    sx={{
                                        fontSize: '0.875rem',              // 👈 Maintained your custom font size
                                        fontWeight: 500,                    // 👈 Maintained your custom font weight
                                        cursor: 'default'                  // 👈 Optional: Changes cursor to regular text arrow
                                    }}
                                >
                                    Del
                                </Typography>
                            }
                            sx={{
                                ml: 1 // 👈 Kept your original margin-left positioning
                            }}
                        /> */}

                        {/* <FormControl size="small" sx={{ minWidth: 160, my: 0.5, mr: 1 }}>
                            <InputLabel id={`carrier-select-label-${rowId}`}>Select Carrier</InputLabel>
                            <Select
                                labelId={`carrier-select-label-${rowId}`}
                                id={`carrier-select-${rowId}`}
                                value={currentCarrier} // Securely bound to row data now
                                label="Select Carrier"
                                onChange={(event) => handleCarrierChange(rowId, event.target.value)}
                            >
                                <MenuItem value="">
                                    <em>None</em>
                                </MenuItem>
                                {carrierList?.map((carrier) => (
                                    <MenuItem key={carrier.carrierId} value={carrier.carrierId}>
                                        {carrier.carrierName}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl> */}
                        {/* CONDITION 1: Row is selected via standard row checkbox selection */}
                        {/* CONDITION 2: Row is standard selected (and NOT del checked) */}
                        {/* {isRowSelected && (
                            <Button
                                variant="contained"
                                size="small"
                                sx={{ backgroundColor: '#A22', textTransform: 'none' }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dispatch(setSelectedDelRowObj(params?.row?.rowDetails));
                                    console.log("Select Del Agent clicked for row:", rowId);
                                    navigate(PATH_DASHBOARD.shipmentBuilding.delCarrierEdit);
                                }}
                            >
                                Select Del Agent
                            </Button>
                        )} */}
                        {/* CONDITION 2: "Del" checkbox is active/clicked for this specific row */}
                        {/* {isDelChecked && (
                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                <Button
                                    variant="contained"
                                    size="small"
                                    sx={{ textTransform: 'none', backgroundColor: "#A22" }}
                                    onClick={(e) => {
                                        setActionType('submit');
                                        e.stopPropagation();
                                        dispatch(setSelectedDelRowObj(params?.row?.rowDetails));
                                        if (selectedDelName && Object.keys(selectedDelName).length !== 0) {
                                            // call for getting carrier accessorials 
                                            // dispatch(getPickupAccessorials(newValue?.terminalEntityId));
                                            setDelSubmitModalOpen(true);
                                        } else {
                                            setSnackbarMessage("Please select a carrier before submitting.");
                                            setSnackbarOpen(true);
                                        }
                                    }}
                                >
                                    Submit
                                </Button>
                                <Button
                                    variant="contained"
                                    size="small"
                                    sx={{
                                        textTransform: 'none',
                                        backgroundColor: '#A22',
                                        '&:hover': { backgroundColor: '#a22' }
                                    }}
                                    onClick={(e) => {
                                        setActionType('addToQueue');
                                        e.stopPropagation();
                                        console.log("Add to Queue clicked for row:", rowId);
                                        dispatch(setSelectedDelRowObj(params?.row?.rowDetails));
                                        if (selectedDelName && Object.keys(selectedDelName).length !== 0) {
                                            // call for getting carrier accessorials 
                                            // dispatch(getPickupAccessorials(newValue?.terminalEntityId));
                                            setDelSubmitModalOpen(true);
                                        } else {
                                            setSnackbarMessage("Please select a carrier before adding to queue.");
                                            setSnackbarOpen(true);
                                        }
                                    }}
                                >
                                    Add to Queue
                                </Button>
                            </Box>
                        )} */}

                        {/* Pro Tip: Consider lifting this Popover out of renderCell to the main component level */}
                        <MenuPopover
                            open={openPopover}
                            anchorEl={anchorEl}
                            onClose={handleClosePopover}
                            sx={{ width: 150, p: 0, bgcolor: '#A22' }}
                            disableScrollLock
                        >
                            <Stack sx={{ p: 1 }}>
                                <MenuItem key="1" onClick={() => handleClickedItem(rowId)} id={"delete"} sx={{ color: "#fff" }}>
                                    Delete
                                </MenuItem>
                            </Stack>
                        </MenuPopover>
                    </Box>
                );
            },
        }
    ];

    // get call for notes
    useEffect(() => {
        dispatch(setTableBeingViewed('shipment view'));
        dispatch(setSelectedShipmentBuildObj({}));
        // dispatch(getShipmentBuildData({
        //     pageNo: paginationModel.page,
        //     pageSize: paginationModel.pageSize,
        // }));
        // dispatch(setSelectedShipments([]));
    }, []);
    useEffect(() => {
        if (shipmentSuccess && operationalMessage) {
            setShipmentSuccessFlag(true);
        }
    }, [shipmentSuccess, operationalMessage])
    useEffect(() => {
        if (location.pathname !== PATH_DASHBOARD.shipmentBuilding.root) return;
        setShipmentViewTableData([]);
        dispatch(getShipmentBuildData({
            pageNo: paginationModel.page,
            pageSize: paginationModel.pageSize,
        }));
    }, [
        location.pathname,
        paginationModel.page,
        paginationModel.pageSize,
        dispatch,
    ]);
    const transformDataGridRows = (apiResponseArray) => {
        if (!Array.isArray(apiResponseArray)) return [];

        return apiResponseArray.map((row) => {
            // 1. Destructure top-level properties safely
            const { shipmentId, shipmentDetails, customerDetails, carrierDetails } = row;

            // 2. Destructure deep nested objects safely using optional chaining (?.)
            const shipper = customerDetails?.airportPickupService === 'Y' ? customerDetails?.pickupAirlineDetails : customerDetails?.shipperDetails;
            const consignee = customerDetails?.airportDeliveryService === 'Y' ? customerDetails?.deliveryAirlineDetails : customerDetails?.consigneeDetails;
            const pickup = carrierDetails?.pickupDetails;
            const linehaul = carrierDetails?.linehaulDetails;
            const delivery = carrierDetails?.deliveryDetails;

            // 3. Build concatenated address strings helper
            const formatAddress = (details) => {
                if (!details) return '';
                const parts = [details.addressLine1, details.addressLine2, details.city, details.state, details.zipCode].filter(Boolean);
                return parts.join(', '); // Result: "Los Angeles, CA, 90001"
            };

            // 4. Return the newly structured row object
            return {
                shipmentId: shipmentId,
                shipmentPRONo: shipmentDetails?.shipmentProNumber ?? "", // Kept empty as requested
                customerName: customerDetails?.customerName ?? "",
                origin: formatAddress(shipper),
                destination: formatAddress(consignee),
                serviceLevel: shipmentDetails?.serviceLevel ?? "",
                pickupAgent: pickup?.carrierName ?? "",
                pickupRouting: pickup?.carrierId ? "Success" : 'Pending',
                linehaulRouting: ((pickup?.pickupRouting === 'PICKUP_LINE_HAUL' || pickup?.pickupRouting === 'PICKUP_LINE_HAUL_DELIVERY') && (pickup?.carrierId)) ? 'Success' : ((linehaul?.linehaulPrimaryInfo?.linehaulRouting === 'LINE_HAUL_ONLY' || linehaul?.linehaulPrimaryInfo?.linehaulRouting === 'LINE_HAUL_DELIVERY') && linehaul?.linehaulPrimaryInfo?.carrierId) ? 'Success' : 'Pending',
                deliveryRouting: (pickup?.pickupRouting === 'PICKUP_LINE_HAUL_DELIVERY' && pickup?.carrierId) ? 'Success' : (linehaul?.linehaulPrimaryInfo?.linehaulRouting === 'LINE_HAUL_DELIVERY' && linehaul?.linehaulPrimaryInfo?.carrierId) ? 'Success' : delivery?.deliveryPrimaryInfo?.carrierId ? "Success" : 'Pending',
                status: shipmentDetails?.status ?? '',
                carrierId: '',
                carrierName: '',
                isShipperAirline: customerDetails?.airportPickupService === 'Y',
                isConsigneeAirline: customerDetails?.airportDeliveryService === 'Y',
                rowDetails: row // Stores the entire original 1st object unmodified
            };
        });
    };
    useEffect(() => {
        // Usage:
        const dataGridRows = shipmentViewData?.length > 0 ? transformDataGridRows(shipmentViewData) : [];
        console.log(dataGridRows);
        setShipmentViewTableData(dataGridRows);
    }, [shipmentViewData])
    useEffect(() => {
        if (error) {
            setSnackbarMessage(`${(error?.error && error?.message) ? `${error?.error}. ${error?.message}` : `${error.message || error}`}`);
            setSnackbarOpen(true);
        }
    }, [error])
    useEffect(() => {
        if (selectedShipments?.length > 0) {
            setValue('consolidateFlag', true);
            const matchedObjects = shipmentViewTableData?.filter(row =>
                selectedShipments.includes(row.shipmentId)
            );
            dispatch(setSelectedShipmentObjects(matchedObjects));
            dispatch(setSelectedShipmentBuildObj(matchedObjects[0]?.rowDetails || {}));
        }
    }, [selectedShipments])

    const pendingFetchTimeoutRef = React.useRef(null);

    const debouncedGetShipmentBuildData = React.useCallback((params) => {
        // 1. Cancel the previous pending API call if the user clicked another page quickly
        if (pendingFetchTimeoutRef.current) {
            clearTimeout(pendingFetchTimeoutRef.current);
        }

        // 2. Set a small delay (e.g., 250ms). Only the last click will fire.
        pendingFetchTimeoutRef.current = setTimeout(() => {
            dispatch(getShipmentBuildData(params));
        }, 250); // 250ms is ideal for rapid page changing
    }, [dispatch]);

    // Clean up the timeout if the component unmounts
    React.useEffect(() => {
        return () => {
            if (pendingFetchTimeoutRef.current) clearTimeout(pendingFetchTimeoutRef.current);
        };
    }, []);


    return (
        <>

            <Box sx={{ height: 600, width: "100%", flex: 1, mt: 2 }}>
                <DataGrid
                    // checkboxSelection={watchedConsolidateFlag}
                    isRowSelectable={(params) => !delCheckedRowIds.includes(params.id)}
                    onRowSelectionModelChange={(newSelectionModel) => {
                        let extractedIdsArray = [];

                        // Support both old array structures and newer Set-based object shapes defensively
                        if (newSelectionModel && typeof newSelectionModel === 'object' && 'ids' in newSelectionModel) {
                            // Convert MUI's internal Set back into a standard array for your .includes() calls
                            extractedIdsArray = Array.from(newSelectionModel.ids || []);
                        } else if (Array.isArray(newSelectionModel)) {
                            extractedIdsArray = newSelectionModel;
                        }

                        // 1. Now safely store a real primitive Array in your state
                        setSelectedRowIds(extractedIdsArray);
                        dispatch(setSelectedShipments(extractedIdsArray));

                        // 2. Sync with your Del checkboxes safely using the extracted array
                        setDelCheckedRowIds((prev) => {
                            const currentDelIds = Array.isArray(prev) ? prev : [];
                            return currentDelIds.filter(id => !extractedIdsArray.includes(id));
                        });
                    }}
                    disableVirtualization={true}
                    rows={shipmentViewTableData || []}
                    columns={shipmentColumns}
                    loading={isShipmentListLoading}
                    getRowId={(row) => row?.shipmentId}
                    pagination
                    slots={{
                        noRowsOverlay: CustomNoRowsOverlay,
                    }}
                    hideFooterSelectedRowCount
                    paginationMode="server"
                    paginationModel={paginationModel || { page: 0, pageSize: 10 }}
                    onPaginationModelChange={(newModel) => {
                        if (!newModel) return;
                        setPaginationModel(newModel);

                        // Use the debounced wrapper here
                        debouncedGetShipmentBuildData({
                            pageNo: newModel.page + 1,
                            pageSize: newModel.pageSize,
                            searchStr: shipmentBuildSearchStr,
                        });
                    }}
                    onPageChange={(newPage) => {
                        dispatch(getShipmentBuildData({ pageNo: newPage + 1, pageSize: pagination?.pageSize || 10, searchStr: shipmentBuildSearchStr, }));
                    }}
                    onPageSizeChange={(newPageSize) => {
                        // Use the debounced wrapper here
                        debouncedGetShipmentBuildData({
                            pageNo: 1,
                            pageSize: newPageSize,
                            searchStr: shipmentBuildSearchStr,
                        });
                    }}
                    pageSizeOptions={[5, 10, 50, 100]}
                    rowCount={isNaN(parseInt(pagination?.totalRecords, 10)) ? 0 : parseInt(pagination.totalRecords, 10)}
                    sx={{
                        // --- 1. Your existing checkbox styles ---
                        '& .MuiDataGrid-columnHeaderCheckbox .MuiDataGrid-checkboxInput': {
                            display: 'none',
                        },
                        '& .MuiDataGrid-cellCheckbox .MuiCheckbox-root': {
                            color: 'rgba(0, 25, 76, 1)',
                        },
                        '& .MuiDataGrid-cellCheckbox .MuiCheckbox-root.Mui-checked': {
                            color: 'rgba(0, 25, 76, 1)',
                        },

                        // --- 2. Make the Selection Checkbox Column Sticky as well ---
                        '& .MuiDataGrid-columnHeaderCheckbox': {
                            position: 'sticky !important',
                            left: '0px !important',
                            zIndex: 3,
                            backgroundColor: '#fff',
                        },
                        '& .MuiDataGrid-cellCheckbox': {
                            position: 'sticky !important',
                            left: '0px !important',
                            zIndex: 1,
                            backgroundColor: '#fff',
                        },

                        // --- 3. Freeze Action Header Column (Offset by checkbox width) ---
                        '& .MuiDataGrid-columnHeader[data-field="actions"]': {
                            position: 'sticky !important',
                            right: '0px !important', // 50px offset accommodates the checkbox column width
                            zIndex: 3,
                            backgroundColor: '#fff',
                            boxShadow: '2px 0px 4px -2px rgba(0,0,0,0.15)', // Right edge shadow divider
                        },

                        // --- 4. Freeze Action Body Cells ---
                        '& .MuiDataGrid-cell[data-field="actions"]': {
                            position: 'sticky !important',
                            right: '0px !important', // Matches header layout mapping offset
                            zIndex: 1,
                            backgroundColor: '#fff',
                            boxShadow: '2px 0px 4px -2px rgba(0,0,0,0.15)',
                        },

                        // --- 5. Preserve Background Highlights during Row Hovers ---
                        '& .MuiDataGrid-row:hover .MuiDataGrid-cellCheckbox': {
                            backgroundColor: '#f5f5f5',
                        },
                        '& .MuiDataGrid-row:hover .MuiDataGrid-cell[data-field="actions"]': {
                            backgroundColor: '#f5f5f5',
                        },
                    }}
                    onCellClick={(params, event) => {
                        if (params.field === 'actions') {
                            event.defaultMuiPrevented = true;
                        }
                    }}
                />
            </Box>

            <Snackbar
                open={shipmentSuccessFlag}
                autoHideDuration={2000}
                onClose={() => {
                    setShipmentSuccessFlag(false);
                    dispatch(setOperationalMessage(''));
                }}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => {
                        setShipmentSuccessFlag(false);
                        dispatch(setOperationalMessage(''));
                    }}
                    severity="success"
                    variant="filled"
                    sx={{ width: '100%' }}
                >
                    {operationalMessage}
                </Alert>
            </Snackbar>

            <Snackbar
                open={snackbarOpen}
                autoHideDuration={3000}
                onClose={() => {
                    setSnackbarOpen(false);
                    dispatch(setOperationalMessage());
                    dispatch(setError());
                }}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => {
                        setSnackbarOpen(false);
                        dispatch(setOperationalMessage());
                        dispatch(setError());
                    }}
                    severity="error"
                    variant="filled"
                    sx={{ width: '100%' }}
                >
                    {snackbarMessage}
                </Alert>
            </Snackbar>

            <ShipmentDelSubmitDialog open={delSubmitModalOpen} onClose={() => setDelSubmitModalOpen(false)} actionType={actionType} />
        </>
    );
}