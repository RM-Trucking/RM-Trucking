import PropTypes from 'prop-types';
import React, { useState, useEffect, useRef } from 'react';

import { useForm, Controller, useFieldArray, useWatch, set, get } from 'react-hook-form';

import {
    Box, Stepper, Step, StepLabel, Typography, TextField, MenuItem,
    Button, Paper, Alert, Snackbar, Checkbox, FormControlLabel, IconButton, Dialog, DialogTitle,
    DialogContent, DialogActions, StepConnector, stepConnectorClasses, styled, Stack, Divider, Accordion,
    AccordionSummary, AccordionDetails, TableContainer, Table, TableHead, TableRow, TableCell,
    TableBody, ListItemText, CircularProgress, InputAdornment, Autocomplete, createFilterOptions,
    ToggleButton, ToggleButtonGroup, Popover, MenuList,

} from '@mui/material';
import CloseIcon from "@mui/icons-material/Close";
import { ErrorBoundary } from 'react-error-boundary';
import { LocalizationProvider, DatePicker, TimePicker } from '@mui/x-date-pickers';

import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import { useNavigate, useLocation } from 'react-router-dom';
import Iconify from '../../components/iconify';
import formatPhoneNumber from '../../utils/formatPhoneNumber';
import NotesTable from '../customer/NotesTable';
import ErrorFallback from '../shared/ErrorBoundary';
import NotesTableForAccessorials from './NotesTableForAccessorials';
import StyledTextField from '../shared/StyledTextField';
import { useDispatch, useSelector } from '../../redux/store';
import { PATH_DASHBOARD } from '../../routes/paths';
import {
    getCustomerStationDropdown, getCarrierTerminalDropdown, searchCustomerStationDropdown,
    getShipperDropdown, getConsigneeDropdown, getShipperAirlineDropdown,
    getConsigneeAirlineDropdown, setPickupAccessorials,
    setLinehaulAccessorials,
    setDeliveryAccessorials,
    getPickupAccessorials,
    getLinehaulAccessorials,
    getDeliveryAccessorials,
    setAccessorialDropdown,
    getAccessorialDropdown,
    getStationAccessorialData,
    getZipToZipCarrierPickupRate,
    getZipToZipCarrierLinehaulRate,
    getZipToZipCarrierDeliveryRate, setError, setOperationalMessage,
    getCargoSpectraDimentions, setCargoSpectraDientions,
} from '../../redux/slices/shipment';
import ItemsSection from './ItemsSection';
import CommoditiesList from './CommoditiesList';
import BadFreightDialog from './BadFreightDialog';
import PrintLabelDialog from './PrintLabelDialog';
import ImageUploadDilog from './ImageUpload';
import { HOST_API_KEY } from '../../config';


const actionBtnSx = {
    bgcolor: "#A22",
    color: "#fff",
    textTransform: "none",
    minWidth: 80,
    height: 28,
    px: 1.5,
    fontSize: 12,
    "&:hover": { bgcolor: "#8b1c1c" },
};
const ActiveStep2 = ({
    type,
    control,
    errors,
    dispatch,
    navigate,
    location,
    setValue,
    huFields,
    removeHU,
    watchedHU,
    getValues,
    appendHU,
    setErrorVisible,
    isHazmatSelected,
    setHazmatModal,
    trigger,
    updateHU,
}) => {
    const cargoApiLoading = useSelector((state) => state?.shipmentdata?.cargoApiLoading);
    const cargoSpectraDropdownList = useSelector((state) => state?.shipmentdata?.cargoSpectraDropdownList);
    const cargoSpectraDimentions = useSelector((state) => state?.shipmentdata?.cargoSpectraDimentions);
    const [badFreightModal, setBadFreightModal] = useState({ open: false, huIdx: null, });
    const [packageDropdownAnchor, setPackageDropdownAnchor] = useState(null);
    const [printLabelModal, setPrintLabelModal] = useState({ open: false, huIdx: null, totalUnits: null, totalHU: null });
    const [uploadDialog, setUploadDialog] = useState({
        open: false,
        mode: "upload",
        imageField: "images",
    });
    const fileInputRef = useRef(null);
    const cameraInputRef = useRef(null);
    const cameraVideoRef = useRef(null);
    const cameraStreamRef = useRef(null);
    const selectedRowRef = useRef(null);
    const [stagedFiles, setStagedFiles] = useState([]);
    const [isDraggingFiles, setIsDraggingFiles] = useState(false);
    const [cameraDialogOpen, setCameraDialogOpen] = useState(false);
    const [imagePreviewDialog, setImagePreviewDialog] = useState({
        open: false,
        images: [],
        itemLabel: "",
    });
    const [fullImageDialog, setFullImageDialog] = useState({
        open: false,
        image: null,
        title: "",
    });
    const [imageErrorSnackbarOpen, setImageErrorSnackbarOpen] = useState(false);

    const logError = (e, i) => {
        // Use an error reporting service here
        console.log('error', i);
    };
    const handleAddHU = () => {
        const units = getValues('handlingUnits');
        const lastUnit = units[units.length - 1];
        // Validation: Check if the required fields in the last unit are filled
        const isFilled =
            lastUnit.uom &&
            lastUnit.unitsCount;

        if (isFilled) {
            appendHU({
                uom: '',
                unitsCount: '',
                unit: lastUnit.unit,
                length: '',
                width: '',
                height: '',
                weight: '',
                weightUnit: lastUnit.weightUnit,
                class: '',
                freightClass: ['50', '55', '60', '65', '70', '85', '92.5', '100', '125', '175', '250', '300', '400'],
                items: [{
                    pieces: '',
                    piecesUom: '',
                    description: '',
                    hazmatInfo: false,
                    hazmatData: null
                }],
                images: [],
                deletedImages: [],
            });
        } else {
            // Show the error snackbar if fields are missing
            setErrorVisible(true);
        }
    };
    const handleCloseImagePreview = () => {
        setImagePreviewDialog({
            open: false,
            images: [],
            itemLabel: "",
            imageField: "images",
        });
        setFullImageDialog({ open: false, image: null, title: "" });
    };
    const handleOpenImagePreview = (
        images,
        itemLabel,
    ) => {
        setImagePreviewDialog({ open: true, images, itemLabel, });
    };
    const handleOpenImageUpload = (

        existingFiles = [],
        mode = "upload",
        imageField = "images",
    ) => {
        setUploadDialog({ open: true, mode, imageField });

    };
    const handleOpenFullImage = (image, title) => {
        setFullImageDialog({ open: true, image, title });
    };

    const handleCloseFullImage = () => {
        setFullImageDialog({ open: false, image: null, title: "" });
    };
    const getBase64ImageMimeType = (value) => {
        const compactValue = String(value || "").trim();

        if (compactValue.startsWith("/9j/")) return "image/jpeg";
        if (compactValue.startsWith("iVBORw0KGgo")) return "image/png";
        if (compactValue.startsWith("R0lGOD")) return "image/gif";
        if (compactValue.startsWith("UklGR")) return "image/webp";
        return "image/jpeg";
    };
    const getImageUrl = (file) => {
        if (!file) return "";
        if (typeof file === "string") {
            const image = file.trim();
            if (/^(data:image\/|https?:\/\/|blob:)/i.test(image)) return image;
            if (looksLikeBase64Image(image))
                return `data:${getBase64ImageMimeType(image)};base64,${image}`;
            return image;
        }
        if (file.url) return file.url;
        if (file.preview) return file.preview;
        if (file.base64) return getImageUrl(file.base64);
        if (file.image) return getImageUrl(file.image);
        if (file instanceof File) return URL.createObjectURL(file);
        if (file.imagePath) {
            try {
                const apiOrigin = new URL(HOST_API_KEY, window.location.origin).origin;
                return new URL(file.imagePath, apiOrigin).href;
            } catch {
                return file.imagePath;
            }
        }
        return "";
    };
    const handleImageLoadError = () => {
        setImageErrorSnackbarOpen(true);
    };
    const getImageName = (file, index) => {
        const fallback = `Image ${index + 1}`;

        if (!file) return fallback;

        if (typeof file === "string") {
            if (looksLikeBase64Image(file) || file.startsWith("data:image/")) {
                return `Image ${index + 1}`;
            }

            return decodeURIComponent(file.split(/[\\/]/).pop() || fallback);
        }

        if (file.name || file.originalName) {
            return file.name || file.originalName;
        }

        const path = file.filename || file.imagePath;
        return path
            ? decodeURIComponent(path.split(/[\\/]/).pop() || fallback)
            : fallback;
    };
    const looksLikeBase64Image = (value) => {
        const compactValue = String(value || "").trim();
        return (
            compactValue.length > 80 && /^[A-Za-z0-9+/]+={0,2}$/.test(compactValue)
        );
    };
    // const handleRemovePreviewImage = (index) => {

    //     const nextImages = imagePreviewDialog.images.filter(
    //         (_, imageIndex) => imageIndex !== index,
    //     );

    //     setImagePreviewDialog((prev) => ({ ...prev, images: nextImages }));
    // };
    const handleRemovePreviewImage = (index) => {
        const rowIndex = selectedRowRef.current;
        const removedImage = imagePreviewDialog.images[index];

        const nextImages = imagePreviewDialog.images.filter(
            (_, imageIndex) => imageIndex !== index
        );

        // 1. Update the preview dialog state
        setImagePreviewDialog((prev) => ({
            ...prev,
            images: nextImages,
        }));

        // 2. Sync the updated images array back to React Hook Form
        if (rowIndex !== null && rowIndex !== undefined) {
            const currentHU = getValues(`handlingUnits.${rowIndex}`);
            updateHU(rowIndex, {
                ...currentHU,
                images: nextImages,
            });
            setValue(`handlingUnits.${rowIndex}.images`, nextImages, {
                shouldDirty: true,
            });
        }
        if (removedImage?.imageId && rowIndex != null) {
            const deletedImages =
                getValues(`handlingUnits.${rowIndex}.deletedImages`) || [];

            setValue(
                `handlingUnits.${rowIndex}.deletedImages`,
                [...deletedImages, { imageId: removedImage.imageId, delete: true }],
                { shouldDirty: true }
            );
        }
        if (removedImage instanceof File) {
            setStagedFiles((prev) => prev.filter((file) => file !== removedImage));
        }
    };

    const handlePackageDetailsClick = (event) => {
        setPackageDropdownAnchor(event.currentTarget);
    };
    const handleClosePackageDropdown = () => {
        setPackageDropdownAnchor(null);
    };
    const handlePackageOptionSelect = async (option) => {
        const apiId = option?.apiId

        if (!apiId) {
            handleClosePackageDropdown();
            return;
        }
        try {
            dispatch(getCargoSpectraDimentions(apiId));
        } catch (err) {
            console.log(err);
        }
    };
    const getDropdownOptionLabel = (option) => {
        if (option === null || option === undefined) return "";
        if (typeof option !== "object") return String(option);

        return (
            option.label ||
            option.name ||
            option.value ||
            option.description ||
            option.deviceName ||
            option.cargoApiName ||
            option.apiName ||
            option.code ||
            option.apiId ||
            option.id ||
            ""
        );
    };

    useEffect(() => {
        const rowIndex = selectedRowRef.current;
        const isEmpty =
            !cargoSpectraDimentions ||
            Object.keys(cargoSpectraDimentions).length === 0;
        if (!isEmpty) {
            if (rowIndex !== null && rowIndex !== undefined && huFields[rowIndex]) {
                updateHU(rowIndex, {
                    ...huFields[rowIndex], // Preserves all other fields in this handling unit
                    length: cargoSpectraDimentions?.length,
                    width: cargoSpectraDimentions?.width,
                    height: cargoSpectraDimentions?.height,
                    weight: cargoSpectraDimentions?.weight,
                    images: cargoSpectraDimentions?.images, // Adds 'images' if missing, or replaces it if present
                });
            }
            // dispatch(setCargoSpectraDientions({}));
            setPackageDropdownAnchor(null);
        }
    }, [cargoSpectraDimentions])
    return (
        <ErrorBoundary
            FallbackComponent={ErrorFallback}
            onError={logError}
            onReset={() => {
                // Optional: reset app state here if necessary before retry
                console.log("Error boundary reset triggered");
            }}
        >
            <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
                <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 4, borderBottom: ' 1px solid rgba(143, 143, 143, 1)' }}>
                    Commodities Details
                </Typography>

                {/* {
                    type === 'Edit' && <Box display="flex" justifyContent="flex-end" sx={{ mb: 2 }}>
                        <Button variant="contained"
                            size="small" sx={{ bgcolor: '#A22', height: 20, fontSize: '0.65rem', textTransform: 'none', mr: 2 }}
                            onClick={() => setPrintLabelModal({
                                open: true, huIdx: watchedHU.length, totalUnits: watchedHU.length, totalHU: (watchedHU || []).reduce((sum, row) => {
                                    return sum + (Number(row?.unitsCount) || 0);
                                }, 0)
                            })}
                        >
                            Print All Labels
                        </Button>
                    </Box>
                } */}

                {huFields.map((hu, huIdx) => (
                    <Paper key={hu.id} variant="outlined" sx={{ p: 3, mb: 4, borderRadius: 2, position: 'relative' }}>
                        {/* Label on Border */}
                        <Typography variant="caption" sx={{ position: 'absolute', top: -10, left: 15, bgcolor: '#fff', px: 1, fontWeight: 'bold' }}>
                            Handling Unit {huIdx + 1}/{huFields.length}
                            {type === 'Edit' && <>
                                <IconButton onClick={(event) => {
                                    selectedRowRef.current = huIdx;
                                    handlePackageDetailsClick(
                                        event,
                                    );
                                }
                                }> <Iconify icon="fluent:cube-12-filled" sx={{ color: '#000', ml: 1 }} /></IconButton>
                                <IconButton title="Upload image" onClick={() => {
                                    selectedRowRef.current = huIdx;
                                    setUploadDialog({
                                        open: true,
                                        mode: "upload",
                                        imageField: "images",
                                    });
                                    setStagedFiles([]);
                                    setIsDraggingFiles(false);
                                }}> <Iconify icon="gridicons:add-image" sx={{ color: '#000' }} /></IconButton>
                                {(hu?.images?.length) > 0 && (
                                    <IconButton
                                        size="small"
                                        title="View images"
                                        onClick={() => {
                                            selectedRowRef.current = huIdx;
                                            handleOpenImagePreview(
                                                hu?.images || [],
                                                `Item ${String(huIdx + 1).padStart(2, "0")}`,
                                            );
                                        }
                                        }
                                        sx={{ p: 0.4, position: "relative" }}
                                    >
                                        <Iconify
                                            icon="mdi:image-multiple"
                                            width={20}
                                            sx={{ color: "#000" }}
                                        />
                                        <Box
                                            sx={{
                                                position: "absolute",
                                                top: -5,
                                                right: -3,
                                                width: 18,
                                                height: 18,
                                                borderRadius: "50%",
                                                bgcolor: "#102a63",
                                                color: "#fff",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                fontSize: 14,
                                                fontWeight: 700,
                                                lineHeight: 1,
                                            }}
                                        >
                                            {watchedHU?.[huIdx]?.images?.length ?? 0}
                                        </Box>
                                    </IconButton>
                                )}
                            </>}

                            {(hu?.images?.length) > 0 && type === 'View' && (
                                <IconButton
                                    size="small"
                                    title="View images"
                                    onClick={() => {
                                        selectedRowRef.current = huIdx;
                                        handleOpenImagePreview(
                                            hu?.images || [],
                                            `Item ${String(huIdx + 1).padStart(2, "0")}`,
                                        );
                                    }
                                    }
                                    sx={{ p: 0.4, position: "relative", ml: 1 }}
                                >
                                    <Iconify
                                        icon="mdi:image-multiple"
                                        width={20}
                                        sx={{ color: "#000" }}
                                    />
                                    <Box
                                        sx={{
                                            position: "absolute",
                                            top: -5,
                                            right: -3,
                                            width: 18,
                                            height: 18,
                                            borderRadius: "50%",
                                            bgcolor: "#102a63",
                                            color: "#fff",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            fontSize: 14,
                                            fontWeight: 700,
                                            lineHeight: 1,
                                        }}
                                    >
                                        {watchedHU?.[huIdx]?.images?.length ?? 0}
                                    </Box>
                                </IconButton>
                            )}

                        </Typography>


                        {/* bad freight  */}
                        <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
                            {/* {
                                type === 'Edit' && <Button variant="contained"
                                    size="small" sx={{ bgcolor: '#A22', height: 20, fontSize: '0.65rem', textTransform: 'none', mr: 2 }}
                                    onClick={() => setPrintLabelModal({ open: true, huIdx: huIdx + 1, totalUnits: watchedHU.length, totalHU: watchedHU[huIdx].unitsCount })}
                                >
                                    Print Label
                                </Button>
                            } */}
                            {/* {type === 'Edit' && (
                                <FormControlLabel
                                    sx={{ alignItems: 'center', m: 0 }} // Centers checkbox with label, removes default margin offsets
                                    control={
                                        <Controller
                                            name={`handlingUnits.${huIdx}.badFreight`}
                                            control={control}
                                            render={({ field }) => (
                                                <Checkbox
                                                    disabled={type === 'View'}
                                                    {...field}
                                                    checked={field.value}
                                                    onChange={(e) => {
                                                        const isChecked = e.target.checked;
                                                        field.onChange(isChecked); // Updates react-hook-form state

                                                        if (isChecked) {
                                                            setBadFreightModal({ open: true, huIdx: huIdx });
                                                        } else {
                                                            setBadFreightModal({ open: false, huIdx: null });
                                                        }
                                                    }}
                                                    size="small"
                                                    sx={{
                                                        p: 0, // Removes extra checkbox padding for perfect alignment
                                                        mr: 1, // Adds standard spacing between checkbox and text
                                                        color: 'rgba(0, 25, 76, 1)',
                                                        '&.Mui-checked': {
                                                            color: 'rgba(0, 25, 76, 1)'
                                                        },
                                                        '&.Mui-disabled': {
                                                            color: 'rgba(0, 25, 76, 1) !important'
                                                        }
                                                    }}
                                                />
                                            )}
                                        />
                                    }
                                    label={
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                display: 'inline-flex',
                                                mr: 2,
                                                alignItems: 'center' // Centers the text and the Iconify package icon together
                                            }}
                                        >
                                            Bad Freight
                                            {getValues(`handlingUnits.${huIdx}.badFreight`) && (
                                                <Iconify
                                                    icon="boxicons:package"
                                                    sx={{ color: 'rgba(143, 194, 230, 1)', ml: 1, mr: 2 }}
                                                />
                                            )}
                                        </Typography>
                                    }
                                />
                            )} */}

                            {/* Clear/Remove Logic */}
                            {type !== 'View' && <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                                {huIdx === 0 ? (
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        onClick={() => setValue(`handlingUnits.0`, {
                                            uom: '', unitsCount: '', unit: 'in', length: '', width: '', height: '', weight: '', weightUnit: 'lbs', class: '',
                                            items: [{ pieces: '', piecesUom: '', description: '', hazmatInfo: false }]
                                        })}
                                        sx={{ height: 20, fontSize: '0.65rem', color: '#000', borderColor: '#000', textTransform: 'none' }}
                                    >
                                        Clear
                                    </Button>
                                ) : (
                                    <Button
                                        variant="contained"
                                        size="small"
                                        onClick={() => removeHU(huIdx)}
                                        sx={{ bgcolor: '#A22', height: 20, fontSize: '0.65rem', textTransform: 'none' }}
                                    >
                                        Remove
                                    </Button>
                                )}
                            </Box>}
                        </Box>

                        {/* Handling Unit Dimensions Row */}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 3, pb: 2.5 }}>
                            <Box sx={{ flex: '1 1 120px' }}>
                                <Controller
                                    name={`handlingUnits.${huIdx}.uom`}
                                    control={control}
                                    render={({ field }) => (
                                        <StyledTextField
                                            {...field}
                                            select
                                            fullWidth
                                            label="Handling Units UOM *"
                                            variant="standard"
                                            InputLabelProps={{ shrink: true }}
                                            SelectProps={{
                                                displayEmpty: true,
                                                // FIXED: Displays the grayed-out placeholder when the value is empty
                                                renderValue: (selected) => {
                                                    if (!selected || selected === "") {
                                                        return <span style={{ color: '#aaa', fontSize: '12px' }}>Select the Handling Units</span>;
                                                    }
                                                    return selected;
                                                },
                                                MenuProps: {
                                                    getContentAnchorEl: null,
                                                    disableScrollLock: true,
                                                    anchorOrigin: {
                                                        vertical: 'bottom',
                                                        horizontal: 'left',
                                                    },
                                                    transformOrigin: {
                                                        vertical: 'top',
                                                        horizontal: 'left',
                                                    },
                                                    PaperProps: {
                                                        sx: {
                                                            marginTop: '4px',
                                                            maxHeight: 300,
                                                            maxWidth: 300
                                                        }
                                                    }
                                                },
                                            }}
                                            disabled={type === 'View'}
                                        >
                                            {/* FIXED: Added a disabled/hidden placeholder menu option */}
                                            <MenuItem value="" disabled sx={{ display: 'none' }}>
                                                Select the Handling Units
                                            </MenuItem>

                                            {['Crate', 'Skid', 'Drum', 'Pail', 'Bundle', 'Bag', 'Barrel', 'Basket', 'Box', 'Carton', 'Jerrican', 'Package', 'Pallet', 'Cylinder', 'Tote', 'Roll', 'Reel', 'Tube'].map(u => (
                                                <MenuItem key={u} value={u}>{u}</MenuItem>
                                            ))}
                                        </StyledTextField>
                                    )}
                                />

                            </Box>
                            <Box sx={{ flex: '1 1 100px' }}>
                                <Controller
                                    name={`handlingUnits.${huIdx}.unitsCount`}
                                    control={control}
                                    rules={{
                                        required: "Handling units count is required",
                                        pattern: {
                                            value: /^[0-9]+$/,
                                            message: "Please enter a valid number"
                                        },
                                        maxLength: {
                                            value: 10,
                                            message: "Handling units cannot exceed 10 digits"
                                        }
                                    }}
                                    render={({ field }) => (
                                        <StyledTextField
                                            {...field}
                                            onChange={(e) => {
                                                const cleanValue = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                                                field.onChange(cleanValue);
                                            }}
                                            fullWidth
                                            label="Handling Units *"
                                            variant="standard"
                                            InputLabelProps={{ shrink: true }}
                                            inputProps={{
                                                inputMode: 'numeric',
                                                pattern: '[0-9]*',
                                                maxLength: 10
                                            }}
                                            error={!!errors?.handlingUnits?.[huIdx]?.unitsCount}
                                            helperText={errors?.handlingUnits?.[huIdx]?.unitsCount?.message || ""}
                                            // FIX: Forces error text to absolute position to stop layout shifting
                                            FormHelperTextProps={{
                                                sx: { position: 'absolute', bottom: -20, left: 0, whiteSpace: 'nowrap' }
                                            }}
                                            disabled={type === 'View'}
                                        />
                                    )}
                                />

                            </Box>

                            <Box sx={{ flex: '1 1 20px' }}>
                                <Controller
                                    name={`handlingUnits.${huIdx}.unit`}
                                    control={control}
                                    render={({ field }) => (
                                        <StyledTextField
                                            {...field}
                                            select
                                            fullWidth
                                            label="Unit *"
                                            variant="standard"
                                            InputLabelProps={{ shrink: true }}
                                            SelectProps={{
                                                displayEmpty: true,
                                                MenuProps: {
                                                    getContentAnchorEl: null,
                                                    disableScrollLock: true,
                                                    anchorOrigin: {
                                                        vertical: 'bottom',
                                                        horizontal: 'left',
                                                    },
                                                    transformOrigin: {
                                                        vertical: 'top',
                                                        horizontal: 'left',
                                                    },
                                                    PaperProps: {
                                                        sx: {
                                                            marginTop: '4px',
                                                            maxHeight: 300,
                                                            maxWidth: 100
                                                        }
                                                    }
                                                },
                                            }}
                                            disabled={type === 'View'}
                                        >
                                            <MenuItem key='in' value={'in'}>in</MenuItem>
                                            <MenuItem key='cm' value={'cm'}>cm</MenuItem>
                                        </StyledTextField>
                                    )}
                                />

                            </Box>

                            {['Length', 'Width', 'Height'].map((dim) => {
                                const fieldName = dim.toLowerCase(); // matches 'length', 'width', 'height'
                                const fieldError = errors?.handlingUnits?.[huIdx]?.[fieldName];

                                return (
                                    <Box key={dim} sx={{ flex: '1 1 80px' }}>
                                        <Box display={'flex'} alignItems={'flex-end'}>
                                            <Controller
                                                name={`handlingUnits.${huIdx}.${fieldName}`}
                                                control={control}
                                                // 1. Validates that the final submitted string is a valid integer or decimal
                                                rules={{
                                                    pattern: {
                                                        value: /^\d*\.?\d*$/,
                                                        message: "Invalid number"
                                                    }
                                                }}
                                                render={({ field }) => (
                                                    <StyledTextField
                                                        {...field}
                                                        // 2. Instantly strips out alphabets and symbols on keypress
                                                        onChange={(e) => {
                                                            let cleanValue = e.target.value;

                                                            // Allow only digits and a single decimal point
                                                            cleanValue = cleanValue.replace(/[^0-9.]/g, '');

                                                            // Prevent entering multiple decimal points (e.g., 10..5 becomes 10.5)
                                                            const splitValue = cleanValue.split('.');
                                                            if (splitValue.length > 2) {
                                                                cleanValue = `${splitValue[0]}.${splitValue.slice(1).join('')}`;
                                                            }

                                                            field.onChange(cleanValue);
                                                        }}
                                                        fullWidth
                                                        label={`Handling ${dim}`}
                                                        variant="standard"
                                                        InputLabelProps={{ shrink: true }}
                                                        // 3. Hints mobile browsers to show a decimal-friendly numeric pad
                                                        inputProps={{ inputMode: 'decimal' }}
                                                        // 4. Connects validation state to the UI layout
                                                        error={!!fieldError}
                                                        helperText={fieldError?.message || ""}
                                                        disabled={type === 'View'}
                                                    />
                                                )}
                                            />
                                        </Box>
                                    </Box>
                                );
                            })}

                            <Box sx={{ flex: '1 1 70px' }}>

                                <Controller name={`handlingUnits.${huIdx}.weight`} control={control} render={({ field }) => (
                                    <StyledTextField disabled={type === 'View'} {...field} fullWidth label="Weight" variant="standard" InputLabelProps={{ shrink: true }} />
                                )} />

                            </Box>

                            <Box display={'flex'} alignItems={'flex-end'} sx={{ flex: '1 1 20px' }}>
                                <Controller
                                    name={`handlingUnits.${huIdx}.weightUnit`}
                                    control={control}
                                    render={({ field }) => (
                                        <StyledTextField
                                            {...field}
                                            select
                                            fullWidth
                                            label=""
                                            variant="standard"
                                            InputLabelProps={{ shrink: true }}
                                            SelectProps={{
                                                displayEmpty: true,
                                                MenuProps: {
                                                    getContentAnchorEl: null,
                                                    disableScrollLock: true,
                                                    anchorOrigin: {
                                                        vertical: 'bottom',
                                                        horizontal: 'left',
                                                    },
                                                    transformOrigin: {
                                                        vertical: 'top',
                                                        horizontal: 'left',
                                                    },
                                                    PaperProps: {
                                                        sx: {
                                                            marginTop: '4px',
                                                            maxHeight: 300,
                                                            maxWidth: 100
                                                        }
                                                    }
                                                },
                                            }}
                                            disabled={type === 'View'}
                                        >
                                            <MenuItem key='lbs' value={'lbs'}>lbs</MenuItem>
                                            <MenuItem key='kgs' value={'kgs'}>kgs</MenuItem>
                                        </StyledTextField>
                                    )}
                                />

                            </Box>
                            <Box sx={{ flex: '1 1 120px' }}>
                                <Controller
                                    name={`handlingUnits.${huIdx}.class`}
                                    control={control}
                                    render={({ field }) => (
                                        <StyledTextField
                                            {...field}
                                            select
                                            fullWidth
                                            label="Class"
                                            variant="standard"
                                            InputLabelProps={{ shrink: true }}
                                            SelectProps={{
                                                displayEmpty: true,
                                                // This ensures the input only shows the value, not the "(Recommended)" text
                                                renderValue: (selected) => selected || <em style={{ fontSize: '12px' }}>Select Class</em>,
                                                MenuProps: {
                                                    getContentAnchorEl: null,
                                                    disableScrollLock: true,
                                                    anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
                                                    transformOrigin: { vertical: 'top', horizontal: 'left' },
                                                    PaperProps: {
                                                        sx: { marginTop: '4px', maxHeight: 200, maxWidth: 350 }
                                                    }
                                                },
                                                inputProps: { maxLength: 255 },
                                            }}
                                            disabled={type === 'View'}
                                        >
                                            {watchedHU[huIdx]?.freightClass?.length > 0 ? (
                                                watchedHU[huIdx]?.freightClass?.map((fc) => {
                                                    const isCalculated = fc === watchedHU[huIdx]?.calculatedFC;

                                                    return (
                                                        <MenuItem
                                                            key={fc}
                                                            value={fc}
                                                            sx={{
                                                                backgroundColor: isCalculated ? '#e3f2fd !important' : 'transparent',
                                                                fontWeight: isCalculated ? 'bold' : 'normal',
                                                                borderLeft: isCalculated ? '4px solid #1976d2' : 'none',
                                                                '&:hover': { backgroundColor: isCalculated ? '#bbdefb !important' : '' }
                                                            }}
                                                        >
                                                            {/* This text is what appears in the DROPDOWN list */}
                                                            {fc} {isCalculated && "(Recommended)"}
                                                        </MenuItem>
                                                    );
                                                })
                                            ) : (
                                                <MenuItem value="" disabled>No freight classes available</MenuItem>
                                            )}
                                        </StyledTextField>
                                    )}
                                />

                            </Box>
                        </Box>



                        {/* Dynamic Items List */}
                        <ItemsSection
                            type={type}
                            huIndex={huIdx}
                            control={control}
                            watchedHU={watchedHU}
                            openHazmat={(hu, itm) => setHazmatModal({ open: true, huIdx: hu, itemIdx: itm })}
                            setValue={setValue}
                        />
                    </Paper>
                ))}

                {/* image upload  */}
                <ImageUploadDilog
                    uploadDialog={uploadDialog}
                    setUploadDialog={setUploadDialog}
                    fileInputRef={fileInputRef}
                    stagedFiles={stagedFiles}
                    setStagedFiles={setStagedFiles}
                    isDraggingFiles={isDraggingFiles}
                    setIsDraggingFiles={setIsDraggingFiles}
                    cameraDialogOpen={cameraDialogOpen}
                    setCameraDialogOpen={setCameraDialogOpen}
                    cameraInputRef={cameraInputRef}
                    cameraVideoRef={cameraVideoRef}
                    cameraStreamRef={cameraStreamRef}
                    getValues={getValues}
                    selectedRowRef={selectedRowRef.current}
                    updateHU={updateHU}
                    handlingUnitImages={watchedHU?.[selectedRowRef.current]?.images || []}
                    onOpenFullImage={handleOpenFullImage}
                />

                {/* bad freight modal  */}
                <BadFreightDialog
                    open={badFreightModal.open}
                    huIdx={badFreightModal.huIdx}
                    handleClose={() => setBadFreightModal({ open: false, huIdx: null })}
                    control={control}
                    setValue={setValue}
                    getValues={getValues}
                    trigger={trigger}
                />
                <PrintLabelDialog
                    open={printLabelModal.open}
                    handleClose={() => setPrintLabelModal({ open: false, huIdx: null, totalUnits: null, totalHU: null })}
                    huIdx={printLabelModal.huIdx}
                    totalUnits={printLabelModal.totalUnits}
                    totalHU={printLabelModal.totalHU}
                />

                {/* Add Handling Unit Button */}
                {type !== 'View' && <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -2 }}>
                    <Button
                        variant="contained"
                        onClick={handleAddHU}
                        sx={{ bgcolor: '#a22', fontSize: '0.75rem', textTransform: 'none' }}
                    >
                        Add Handling Unit
                    </Button>
                </Box>}

                {/* Emergency Contact: Conditional Render */}
                {isHazmatSelected && (
                    <Paper variant="outlined" sx={{ p: 3, mt: 4, borderRadius: 2, position: 'relative' }}>
                        <Typography variant="caption" sx={{ position: 'absolute', top: -10, left: 15, bgcolor: '#fff', px: 1, fontWeight: 'bold' }}>
                            Emergency Contact
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 3, mt: 1 }}>
                            <Box sx={{ flex: '1 1 30%' }}>
                                <Controller
                                    name="emergencyContactName"
                                    control={control}
                                    rules={{
                                        required: 'Contact Name is required',
                                        // 1. FIXED: Schema validation check blocking data payloads past 100 characters
                                        maxLength: {
                                            value: 100,
                                            message: 'Contact Name cannot exceed 100 characters'
                                        }
                                    }}
                                    render={({ field, fieldState: { error } }) => (
                                        <StyledTextField
                                            {...field}
                                            onChange={(e) => {
                                                // 2. FIXED: Truncates pasted text immediately to a 100 character maximum limit
                                                const val = e.target.value;
                                                field.onChange(val.slice(0, 100));
                                            }}
                                            fullWidth
                                            label="Contact Name"
                                            variant="standard"
                                            required={isHazmatSelected}
                                            // 3. FIXED: Attaches the error indicator and string feedback message dynamically
                                            error={!!error}
                                            InputLabelProps={{ shrink: true }}
                                            helperText={error ? error.message : ''}
                                            // 4. FIXED: Hard browser barrier blocking physical keyboard strokes at character 100
                                            inputProps={{
                                                maxLength: 100
                                            }}
                                            disabled={type === 'View'}
                                        />
                                    )}
                                />

                            </Box>
                            <Box sx={{ flex: '1 1 30%' }}>

                                <Controller

                                    name={'emergencyContactPhone'}

                                    control={control}

                                    rules={{
                                        required: 'Phone number is required',
                                        maxLength: {
                                            value: 20,
                                            message: 'Phone number cannot exceed 20 characters'
                                        },
                                        validate: (value) => {
                                            if (!value) return true; // Allow empty

                                            // 1. Check for all zeros (strips formatting and checks if only 0s remain)
                                            const digitsOnly = value.replace(/\D/g, '');
                                            const isAllZeros = digitsOnly.length > 0 && /^0+$/.test(digitsOnly);

                                            if (isAllZeros) return 'Phone number cannot be all zeros';

                                            // 2. Format validation (Optional: adjust regex if you want a specific pattern for 20 chars)
                                            // If you just want to allow any 20 chars, the maxLength rule above handles it.

                                            return true;
                                        }
                                    }}

                                    render={({ field: { onChange, value, ...field }, fieldState: { error } }) => (

                                        <StyledTextField

                                            {...field}

                                            value={value || ''}

                                            variant="standard"

                                            fullWidth

                                            label={`Phone Number`}

                                            inputProps={{ maxLength: 20 }}

                                            error={!!error}

                                            InputLabelProps={{ shrink: true }}
                                            helperText={error ? error.message : ''}

                                            onChange={(e) => {
                                                const val = e.target.value;

                                                // 1. Prevent initial empty space
                                                if (val.startsWith(' ')) return;

                                                // 2. Format and enforce 20-character string limit
                                                const formattedValue = formatPhoneNumber(val).slice(0, 20);
                                                onChange(formattedValue);
                                            }}

                                            required={isHazmatSelected}
                                            disabled={type === 'View'}

                                        />

                                    )}

                                />
                            </Box>
                        </Box>
                    </Paper>
                )}

                {/* Commodities List Table */}
                <CommoditiesList watchedHU={watchedHU} />

                <Dialog
                    open={imagePreviewDialog.open}
                    onClose={handleCloseImagePreview}
                    maxWidth="md"
                    fullWidth
                >
                    <DialogTitle sx={{ fontWeight: 700, fontSize: 16, pr: 5 }}>
                        Uploaded Images - {imagePreviewDialog.itemLabel}
                        <IconButton
                            onClick={handleCloseImagePreview}
                            size="small"
                            sx={{ position: "absolute", right: 12, top: 12 }}
                        >
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </DialogTitle>
                    <DialogContent dividers>
                        {imagePreviewDialog.images.length === 0 ? (
                            <Typography sx={{ fontSize: 13 }}>
                                No uploaded images available.
                            </Typography>
                        ) : (
                            <Stack direction="row" flexWrap="wrap" gap={2}>
                                {imagePreviewDialog.images.map((file, index) => {
                                    const imageUrl = getImageUrl(file);

                                    return (
                                        <Stack
                                            key={`${getImageName(file, index)}-${index}`}
                                            spacing={0.7}
                                            sx={{ width: 170 }}
                                        >
                                            <Box
                                                sx={{
                                                    position: "relative",
                                                    width: 170,
                                                    height: 130,
                                                    border: "1px solid #d0d0d0",
                                                    borderRadius: 1,
                                                    overflow: "hidden",
                                                    bgcolor: "#f7f7f7",
                                                }}
                                            >
                                                {imageUrl ? (
                                                    <Box
                                                        component="img"
                                                        src={imageUrl}
                                                        alt={getImageName(file, index)}
                                                        onClick={() =>
                                                            handleOpenFullImage(file, getImageName(file, index))
                                                        }
                                                        onError={handleImageLoadError}
                                                        sx={{
                                                            width: "100%",
                                                            height: "100%",
                                                            objectFit: "cover",
                                                            cursor: "zoom-in",
                                                        }}
                                                    />
                                                ) : (
                                                    <Stack
                                                        alignItems="center"
                                                        justifyContent="center"
                                                        sx={{ height: "100%", opacity: 0.5 }}
                                                    >
                                                        <Iconify icon="mdi:image-off" width={28} />
                                                    </Stack>
                                                )}
                                                {type !== 'View' && <IconButton
                                                    size="small"
                                                    title="Remove image"
                                                    onClick={() => handleRemovePreviewImage(index)}
                                                    sx={{
                                                        position: "absolute",
                                                        top: 4,
                                                        right: 4,
                                                        bgcolor: "rgba(255,255,255,0.9)",
                                                        color: "#A22",
                                                        "&:hover": { bgcolor: "#fff" },
                                                    }}
                                                >
                                                    <Iconify icon="mdi:close-circle" width={18} />
                                                </IconButton>}
                                            </Box>
                                            <Typography sx={{ fontSize: 12, wordBreak: "break-word" }}>
                                                {getImageName(file, index)}
                                            </Typography>
                                        </Stack>
                                    );
                                })}
                            </Stack>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ px: 2, pb: 2 }}>
                        <Button
                            variant="contained"
                            size="small"
                            onClick={handleCloseImagePreview}
                            sx={{ ...actionBtnSx, height: 32, minWidth: 70 }}
                        >
                            OK
                        </Button>
                    </DialogActions>
                </Dialog>
                <Dialog
                    open={fullImageDialog.open}
                    onClose={handleCloseFullImage}
                    maxWidth="lg"
                    fullWidth
                >
                    <DialogTitle sx={{ fontWeight: 700, fontSize: 16, pr: 5 }}>
                        {fullImageDialog.title || "Image Preview"}
                        <IconButton
                            onClick={handleCloseFullImage}
                            size="small"
                            sx={{ position: "absolute", right: 12, top: 12 }}
                        >
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </DialogTitle>
                    <DialogContent dividers sx={{ bgcolor: "#111", p: 2 }}>
                        {getImageUrl(fullImageDialog.image) ? (
                            <Box
                                component="img"
                                src={getImageUrl(fullImageDialog.image)}
                                alt={fullImageDialog.title || "Image Preview"}
                                onError={handleImageLoadError}
                                sx={{
                                    display: "block",
                                    maxWidth: "100%",
                                    maxHeight: "75vh",
                                    mx: "auto",
                                    objectFit: "contain",
                                    bgcolor: "#fff",
                                }}
                            />
                        ) : (
                            <Stack
                                alignItems="center"
                                justifyContent="center"
                                sx={{ minHeight: 320, color: "#fff" }}
                                spacing={1}
                            >
                                <Iconify icon="mdi:image-off" width={32} />
                                <Typography sx={{ fontSize: 13 }}>
                                    Image preview unavailable.
                                </Typography>
                            </Stack>
                        )}
                    </DialogContent>
                </Dialog>
                <Snackbar
                    open={imageErrorSnackbarOpen}
                    autoHideDuration={5000}
                    onClose={() => setImageErrorSnackbarOpen(false)}
                    anchorOrigin={{ vertical: "top", horizontal: "right" }}
                >
                    <Alert
                        severity="error"
                        onClose={() => setImageErrorSnackbarOpen(false)}
                        sx={{ width: "100%" }}
                    >
                        Unable to load the image. Please try again.
                    </Alert>
                </Snackbar>
                <Popover
                    open={Boolean(packageDropdownAnchor)}
                    anchorEl={packageDropdownAnchor}
                    onClose={handleClosePackageDropdown}
                    anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                    transformOrigin={{ vertical: "top", horizontal: "center" }}
                    PaperProps={{
                        sx: {
                            mt: 0.5,
                            minWidth: 180,
                            maxWidth: 260,
                            maxHeight: 280,
                            border: "1px solid #d9d9d9",
                            boxShadow: "0 8px 20px rgba(0,0,0,0.12)",
                        },
                    }}
                >
                    {cargoApiLoading ? (
                        <Stack
                            direction="row"
                            alignItems="center"
                            spacing={1}
                            sx={{ px: 2, py: 1.5 }}
                        >
                            <CircularProgress size={16} />
                            <Typography sx={{ fontSize: 12 }}>Loading...</Typography>
                        </Stack>
                    ) : cargoSpectraDropdownList?.length > 0 ? (
                        <MenuList dense sx={{ py: 0.5 }}>
                            {cargoSpectraDropdownList?.map((option, index) => (
                                <MenuItem
                                    key={
                                        option?.apiId ||

                                        index
                                    }
                                    onClick={() => handlePackageOptionSelect(option)}
                                    sx={{ fontSize: 12, minHeight: 30 }}
                                >
                                    {getDropdownOptionLabel(option)}
                                </MenuItem>
                            ))}
                        </MenuList>
                    ) : (
                        <Typography sx={{ px: 2, py: 1.5, fontSize: 12 }}>
                            No package details available
                        </Typography>
                    )}
                </Popover>

            </Paper>
        </ErrorBoundary>
    );
};
export default ActiveStep2; 