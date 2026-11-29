import { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Modal, Platform, KeyboardAvoidingView, useWindowDimensions, DeviceEventEmitter } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ticketService, tripService, tourService, tourGuideService, paymentMethodService, currencyService, hotelService } from '../../src/services/services';
import { addToQueue, cacheFormData, getCachedFormData } from '../../src/services/offlineStorage';
import { generateSerialNumber } from '../../src/utils/serialUtils';
import PrinterModal from '../../src/components/PrinterModal';
import { notificationService } from '../../src/services/notificationService';
import * as Network from 'expo-network';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { MapPin, Building, Check, AlertCircle, DollarSign, CalendarX, Plus } from 'lucide-react-native';
import SubHeader from '../../src/components/SubHeader';

import {
  Block, Label, DarkInput, DarkSelect, SearchableSelect,
  TogglePill, CheckboxRight, CustomAlertModal, CustomConfirmModal,
  ToastBanner, TimePickerModal
} from '../../src/components/TicketFormComponents';
import PremiumLoadingScreen from '../../src/components/PremiumLoadingScreen';
import { getCachedTicketStyles } from '../../src/theme/ticketStyles';

export default function AddTicketScreen() {
  const { THEME, themeName, toggleTheme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  const isTablet = width >= 600;
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const targetTripId = params?.tripId ? String(params.tripId) : null;

  const scrollRef = useRef(null);
  const fieldPositions = useRef({});
  const isSubmittingRef = useRef(false);
  const [errors, setErrors] = useState({});

  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [checkingTrips, setCheckingTrips] = useState(true);
  const [showNoTripsModal, setShowNoTripsModal] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const isOnlineRef = useRef(true);

  const [trips, setTrips] = useState([]);
  const [tours, setTours] = useState([]);
  const [tourGuides, setTourGuides] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [rates, setRates] = useState([]);
  const [hotels, setHotels] = useState([]);

  // Printer state
  const [printTicket, setPrintTicket] = useState(null);

  // UI Toggles
  const [showEmail, setShowEmail] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [showClient, setShowClient] = useState(false);
  const [includeGuide, setIncludeGuide] = useState(false);
  const [includeTour, setIncludeTour] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  // Custom Alert / Confirm / Toast States
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });
  const [alertConfig, setAlertConfig] = useState({ visible: false, title: '', text: '', icon: 'info', onOk: null });
  const [confirmConfig, setConfirmConfig] = useState({ visible: false, title: '', text: '', icon: 'question', onConfirm: null, onCancel: null });

  const showToast = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, visible: false }));
    }, 3000);
  };

  const showAlert = (title, text, icon = 'info', onOk = null) => {
    setAlertConfig({ visible: true, title, text, icon, onOk });
  };

  const showConfirm = (title, text, onConfirm, icon = 'question', onCancel = null) => {
    setConfirmConfig({ visible: true, title, text, icon, onConfirm, onCancel });
  };

  const [form, setForm] = useState({
    trip: '',
    hotel: '',
    isPrivateAddress: false,
    roomNumber: '',
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    price: '',
    paid: '',
    currency: 'USD',
    paymentMethod: '',
    deliveryLocation: '',
    deliveryTime: '23:30',
    deliveryDate: 'today',
    guidePercentage: '',
    tourGuide: '',
    tour: '',
    note: '',
    deliveryMethods: {
      link: { enabled: false },
      edit: { enabled: false },
      usb: { enabled: false },
      cd: { enabled: false },
      smallFrame: { enabled: false },
      bigFrame: { enabled: false },
      photoBook: { enabled: false },
      photo: { enabled: false },
      print: { enabled: false },
      mug: { enabled: false },
      video: { enabled: false },
    }
  });

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleDelivery = (key) => setForm(f => {
    const currentlyEnabled = f.deliveryMethods[key]?.enabled;
    const nextEnabled = !currentlyEnabled;
    const isNoQuantityItem = key === 'link' || key === 'video' || key === 'edit' || key === 'photo';
    return {
      ...f,
      deliveryMethods: {
        ...f.deliveryMethods,
        [key]: {
          enabled: nextEnabled,
          quantity: isNoQuantityItem ? '1' : (nextEnabled ? (Number(f.deliveryMethods[key]?.quantity) > 0 ? f.deliveryMethods[key].quantity : '1') : '0')
        }
      }
    };
  });
  const updateDeliveryQuantity = (key, val) => setForm(f => ({
    ...f,
    deliveryMethods: {
      ...f.deliveryMethods,
      [key]: { ...f.deliveryMethods[key], quantity: val }
    }
  }));

  const loadAndCheck = useCallback(async () => {
    setDataLoading(true);
    setCheckingTrips(true);
    let loadedTrips = [];
    let loadedPms = [];
    try {
      const online = (await Network.getNetworkStateAsync()).isConnected;
      setIsOnline(online);
      isOnlineRef.current = online;

      const extractData = (res) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (Array.isArray(res.data)) return res.data;
        if (Array.isArray(res.data?.data)) return res.data.data;
        if (Array.isArray(res.items)) return res.items;
        return [];
      };

      if (online) {
        try {
          const [tripsRes, toursRes, guidesRes, pmRes, ratesRes, hotelsRes] = await Promise.all([
            tripService.getToday().catch(() => ({ data: { data: [] } })),
            tourService.getAll().catch(() => ({ data: { data: [] } })),
            tourGuideService.getAll().catch(() => ({ data: { data: [] } })),
            paymentMethodService.getAll().catch(() => ({ data: { data: [] } })),
            currencyService.getRates().catch(() => ({ data: { data: [] } })),
            hotelService.getAll().catch(() => ({ data: { data: [] } })),
          ]);

          const todayDateStr = new Date().toLocaleDateString('en-CA');
          const rawTrips = extractData(tripsRes);
          loadedTrips = rawTrips.filter(t => t.tripDate && new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
          if (loadedTrips.length === 0 && rawTrips.length > 0) {
            loadedTrips = rawTrips;
          }
          let loadedTours = extractData(toursRes);
          const loadedGuides = extractData(guidesRes);
          loadedPms = extractData(pmRes);
          const loadedRates = extractData(ratesRes);
          const loadedHotels = extractData(hotelsRes);

          // If online fetch returned empty tours, attempt recovery from local persistent cache
          if (loadedTours.length === 0) {
            const cachedTours = await getCachedFormData('tours');
            if (Array.isArray(cachedTours) && cachedTours.length > 0) {
              loadedTours = cachedTours;
            }
          }

          setTrips(loadedTrips);
          setTours(loadedTours);
          setTourGuides(loadedGuides);
          setPaymentMethods(loadedPms);
          setRates(loadedRates);
          setHotels(loadedHotels);

          if (loadedTrips.length > 0) {
            await cacheFormData('trips', loadedTrips);
            await cacheFormData('assigned_trips', loadedTrips);
          }
          if (loadedTours.length > 0) await cacheFormData('tours', loadedTours);
          if (loadedGuides.length > 0) await cacheFormData('tour_guides', loadedGuides);
          if (loadedPms.length > 0) await cacheFormData('paymentMethods', loadedPms);
          if (loadedRates.length > 0) await cacheFormData('rates', loadedRates);
          if (loadedHotels.length > 0) await cacheFormData('hotels', loadedHotels);
        } catch (apiErr) {
          console.warn('[AddTicket] Online fetch failed, falling back to cache:', apiErr.message);
          const cachedTrips = (await getCachedFormData('trips')) || (await getCachedFormData('assigned_trips'));
          const cachedTours = await getCachedFormData('tours');
          const cachedGuides = await getCachedFormData('tour_guides');
          const cachedPms = await getCachedFormData('paymentMethods');
          const cachedRates = await getCachedFormData('rates');
          const cachedHotels = await getCachedFormData('hotels');

          const todayDateStr = new Date().toLocaleDateString('en-CA');
          const allCached = Array.isArray(cachedTrips) ? cachedTrips : [];
          loadedTrips = allCached.filter(t => t.tripDate && new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
          if (loadedTrips.length === 0 && allCached.length > 0) {
            loadedTrips = allCached;
          }
          loadedPms = Array.isArray(cachedPms) ? cachedPms : [];
          setTrips(loadedTrips);
          setTours(Array.isArray(cachedTours) ? cachedTours : []);
          setTourGuides(Array.isArray(cachedGuides) ? cachedGuides : []);
          setPaymentMethods(loadedPms);
          setRates(Array.isArray(cachedRates) ? cachedRates : []);
          setHotels(Array.isArray(cachedHotels) ? cachedHotels : []);
        }
      } else {
        const cachedTrips = (await getCachedFormData('trips')) || (await getCachedFormData('assigned_trips'));
        const cachedTours = await getCachedFormData('tours');
        const cachedGuides = await getCachedFormData('tour_guides');
        const cachedPms = await getCachedFormData('paymentMethods');
        const cachedRates = await getCachedFormData('rates');
        const cachedHotels = await getCachedFormData('hotels');

        const todayDateStr = new Date().toLocaleDateString('en-CA');
        const allCached = Array.isArray(cachedTrips) ? cachedTrips : [];
        loadedTrips = allCached.filter(t => t.tripDate && new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
        if (loadedTrips.length === 0 && allCached.length > 0) {
          loadedTrips = allCached;
        }
        loadedPms = Array.isArray(cachedPms) ? cachedPms : [];
        setTrips(loadedTrips);
        setTours(Array.isArray(cachedTours) ? cachedTours : []);
        setTourGuides(Array.isArray(cachedGuides) ? cachedGuides : []);
        setPaymentMethods(loadedPms);
        setRates(Array.isArray(cachedRates) ? cachedRates : []);
        setHotels(Array.isArray(cachedHotels) ? cachedHotels : []);
      }

      // Pre-select Cash payment method if not set, and ensure 23:30 delivery time
      const cashPm = (Array.isArray(loadedPms) ? loadedPms : []).find(pm => (pm.name || '').toLowerCase() === 'cash');
      setForm(f => ({
        ...f,
        paymentMethod: f.paymentMethod || (cashPm ? cashPm._id : f.paymentMethod),
        deliveryTime: f.deliveryTime || '23:30'
      }));

      if (user && (user.role === 'photographer' || user.role === 'photographer-responsible')) {
        if (loadedTrips.length === 0) {
          Alert.alert(
            'تنبيه',
            'أنت غير مسند لأي رحلة اليوم. لا يمكنك إضافة تذاكر حتى يتم إسنادك إلى رحلة من مدير النظام.',
            [{ text: 'حسناً', onPress: () => router.replace('/(tabs)') }]
          );
        } else {
          if (loadedTrips.length > 0) {
            const matchingParamTrip = targetTripId ? loadedTrips.find(t => String(t._id || t.id) === targetTripId) : null;
            if (matchingParamTrip) {
              set('trip', matchingParamTrip._id || matchingParamTrip.id);
            } else {
              const now = new Date();
              // Sort trips by departure time ascending
              const sortedTrips = [...loadedTrips].sort((a, b) => new Date(a.tripDate) - new Date(b.tripDate));

              // Find the latest trip whose departure time has already arrived (tripDate <= now)
              let activeTrip = null;
              for (let i = 0; i < sortedTrips.length; i++) {
                if (new Date(sortedTrips[i].tripDate) <= now) {
                  activeTrip = sortedTrips[i];
                } else {
                  break;
                }
              }

              // If none has arrived yet (early morning), pick the first upcoming trip
              const selected = activeTrip || sortedTrips[0];
              set('trip', selected._id || selected.id);
            }
          }
        }
      }
    } catch (err) {
      console.warn('[AddTicket] Load error:', err.message);
    } finally {
      setDataLoading(false);
      setCheckingTrips(false);
    }
  }, [user, targetTripId]);

  useEffect(() => {
    loadAndCheck();
  }, [loadAndCheck]);

  // Periodic network check
  useEffect(() => {
    let isMounted = true;
    const interval = setInterval(async () => {
      const netState = await Network.getNetworkStateAsync();
      const onlineNow = netState.isConnected;

      if (isMounted && onlineNow !== isOnlineRef.current) {
        isOnlineRef.current = onlineNow;
        setIsOnline(onlineNow);

        if (onlineNow) {
          console.log('[AddTicket] Connection restored — refreshing trips and form data...');
          loadAndCheck();
        }
      }
    }, 4000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [loadAndCheck]);

  const handleSubmit = async () => {
    if (isSubmittingRef.current || loading) return;

    // 1. Validate required fields
    const newErrors = {};
    if (!form.trip) newErrors.trip = 'Trip is required';
    if (!form.hotel) newErrors.hotel = form.isPrivateAddress ? 'Private address is required' : 'Hotel is required';
    if (!form.roomNumber) newErrors.roomNumber = 'Room number is required';
    if (!form.deliveryTime) newErrors.deliveryTime = 'Delivery time is required';
    if (!form.paymentMethod) newErrors.paymentMethod = 'Payment method is required';
    if (!form.price || isNaN(parseFloat(form.price)) || parseFloat(form.price) < 0) newErrors.price = 'Price is required';
    if (includeTour && !form.tour) newErrors.tour = 'Tour selection is required';
    if (includeGuide && !form.guidePercentage) newErrors.guidePercentage = 'Guide % is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      // Auto-scroll directly to the first missing field smoothly
      const fieldOrder = ['trip', 'hotel', 'roomNumber', 'deliveryTime', 'paymentMethod', 'price', 'tour', 'guidePercentage'];
      const firstMissing = fieldOrder.find(key => newErrors[key]);
      if (firstMissing && fieldPositions.current[firstMissing] !== undefined) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, fieldPositions.current[firstMissing] - 16),
          animated: true,
        });
      }
      return;
    }

    const selectedTripObj = trips.find(t => t._id === form.trip);
    if (!selectedTripObj) {
      showAlert('Attention', 'Selected trip not found', 'warning');
      return;
    }

    // Format tripTime and date fields from selected trip date
    const tripDate = new Date(selectedTripObj.tripDate);
    let tripTime = '-';
    let tripDay = null, tripMonth = null, tripYear = null;
    if (!isNaN(tripDate.getTime())) {
      const hours = String(tripDate.getHours()).padStart(2, '0');
      const minutes = String(tripDate.getMinutes()).padStart(2, '0');
      tripTime = `${hours}:${minutes}`;
      tripDay   = tripDate.getDate();
      tripMonth = tripDate.getMonth() + 1;
      tripYear  = tripDate.getFullYear();
    }

    // Boat name from the populated trip
    const tripBoatName =
      selectedTripObj.boatId?.name ||
      selectedTripObj.submarineId?.name ||
      selectedTripObj.boatName ||
      'Sharks Trip';

    // Format delivery methods with quantities for Zod validation compatibility
    const formattedDeliveryMethods = {
      cd: { enabled: !!form.deliveryMethods?.cd?.enabled, quantity: form.deliveryMethods?.cd?.enabled ? (Number(form.deliveryMethods.cd.quantity) || 1) : 0 },
      usb: { enabled: !!form.deliveryMethods?.usb?.enabled, quantity: form.deliveryMethods?.usb?.enabled ? (Number(form.deliveryMethods.usb.quantity) || 1) : 0 },
      link: { enabled: !!form.deliveryMethods?.link?.enabled, quantity: form.deliveryMethods?.link?.quantity || 1 },
      edit: { enabled: !!form.deliveryMethods?.edit?.enabled, quantity: form.deliveryMethods?.edit?.quantity || 1 },
      bigFrame: { enabled: !!form.deliveryMethods?.bigFrame?.enabled, quantity: form.deliveryMethods?.bigFrame?.enabled ? (Number(form.deliveryMethods.bigFrame.quantity) || 1) : 0 },
      smallFrame: { enabled: !!form.deliveryMethods?.smallFrame?.enabled, quantity: form.deliveryMethods?.smallFrame?.enabled ? (Number(form.deliveryMethods.smallFrame.quantity) || 1) : 0 },
      photoBook: { enabled: !!form.deliveryMethods?.photoBook?.enabled, quantity: form.deliveryMethods?.photoBook?.enabled ? (Number(form.deliveryMethods.photoBook.quantity) || 1) : 0 },
      mug: { enabled: !!form.deliveryMethods?.mug?.enabled, quantity: form.deliveryMethods?.mug?.enabled ? (Number(form.deliveryMethods.mug.quantity) || 1) : 0 },
      print: { enabled: !!form.deliveryMethods?.print?.enabled, quantity: form.deliveryMethods?.print?.enabled ? (Number(form.deliveryMethods.print.quantity) || 1) : 0 },
      photoOnly: { enabled: !!form.deliveryMethods?.photo?.enabled, quantity: form.deliveryMethods?.photo?.enabled ? (Number(form.deliveryMethods.photo.quantity) || 0) : 0 },
    };

    const hasVideo = !!form.deliveryMethods?.video?.enabled;

    const egpRate = rates.find((r) => r.currency === form.currency)?.rateToEGP || 1;
    const priceInEGP = (parseFloat(form.price) || 0) * egpRate;
    const rest = (parseFloat(form.price) || 0) - (parseFloat(form.paid) || 0);

    const tripLeader =
      selectedTripObj.leaderId?._id ||
      selectedTripObj.leaderId ||
      (selectedTripObj.photographers && selectedTripObj.photographers.length > 0
        ? (selectedTripObj.photographers[0]._id || selectedTripObj.photographers[0])
        : null);

    const payload = {
      ...form,
      tripLeader,
      includeEmail: showEmail,
      isPrivateAddress: form.isPrivateAddress,
      price: parseFloat(form.price) || 0,
      paid: parseFloat(form.paid) || 0,
      priceInEGP,
      rest: Math.max(0, rest),
      tripTime,
      // Date fields for the BLE printer receipt
      day:   tripDay,
      month: tripMonth,
      year:  tripYear,
      // Boat name for the BLE printer receipt
      boatName: tripBoatName,
      // Photographers from the selected trip (populated objects with firstName, nickName, etc.)
      photographers: selectedTripObj.photographers || [],
      deliveryMethods: formattedDeliveryMethods,
      hasVideo,
      // Format tour and guidePercentage correctly to avoid Zod schema validation errors
      tour: includeTour && form.tour ? form.tour : null,
      tourGuide: form.tourGuide || '',
      guidePercentage: includeGuide && form.guidePercentage ? parseFloat(form.guidePercentage) || 0 : 0,
    };

    isSubmittingRef.current = true;
    setLoading(true);
    let saveSuccessful = false;
    try {
      const online = (await Network.getNetworkStateAsync()).isConnected;
      if (online) {
        const res = await ticketService.create(payload);
        saveSuccessful = true;
        showToast('Ticket added successfully!', 'success');
        DeviceEventEmitter.emit('tickets-updated');
        
        // Always prompt to print after creating successfully online
        showConfirm(
          'Ticket Saved',
          'Would you like to print this ticket now?',
          () => setPrintTicket(res.data.data),
          'printer',
          () => router.replace('/(tabs)')
        );
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const deviceUuid = await AsyncStorage.getItem('device_uuid');
        payload.serialNumber = generateSerialNumber(user?._id || user?.id, deviceUuid);
        const localId = await addToQueue({ type: 'CREATE', data: payload });
        payload._id = `offline_${localId}`;
        saveSuccessful = true;
        showToast('Saved offline. Will sync when online.', 'info');
        DeviceEventEmitter.emit('tickets-updated');
        
        // Immediate local notification alert for UX confirmation
        await notificationService.scheduleLocal(
          '💾 تم حفظ التذكرة أوفلاين',
          `تذكرة رقم (${payload.serialNumber}) محفوظة بنجاح وسوف تتزامن تلقائياً.`,
          { route: '/(tabs)' }
        );

        showConfirm(
          'Offline Ticket Saved',
          'Would you like to print this offline ticket now?',
          () => setPrintTicket(payload),
          'printer',
          () => router.replace('/(tabs)')
        );
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.response?.data?.error || err.message;
      console.error('[AddTicket] Submit error details:', err.response?.data || err);
      showAlert('Error', errorMsg, 'error');
    } finally {
      setLoading(false);
      if (!saveSuccessful) {
        isSubmittingRef.current = false;
      }
    }
  };

  const selectedTrip = trips.find(t => t._id === form.trip);
  const getTripTimeStr = (dateVal) => {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    return ` - ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const tripLabel = selectedTrip
    ? `${selectedTrip.boatId?.name || selectedTrip.submarineId?.name || selectedTrip.speedId?.name || selectedTrip.supplierId?.name || 'رحلة'}${getTripTimeStr(selectedTrip.tripDate)}`
    : 'No trip assigned';

  if (dataLoading || checkingTrips) {
    return <PremiumLoadingScreen subtitle="جاري تحميل بيانات الرحلات والتحقق من التعيين..." />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

        {/* STANDARDIZED SUB HEADER */}
        <SubHeader
          title="إضافة تذكرة"
          subtitle="إنشاء تذكرة جديدة وإضافتها للنظام"
          icon={Plus}
        />

        <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent}>

          {/* 1. TRIP SELECTION */}
          <Block
            onLayout={(e) => { fieldPositions.current['trip'] = e.nativeEvent.layout.y; }}
            style={{ borderColor: errors.trip ? (THEME.danger || '#EF4444') : THEME.border, borderWidth: errors.trip ? 1.5 : 1, backgroundColor: errors.trip ? ((THEME.danger || '#EF4444') + '08') : 'transparent' }}
          >
            <DarkSelect
              value={form.trip}
              onSelect={(v) => set('trip', v)}
              options={trips.map(t => ({
                value: t._id,
                label: `${t.boatId?.name || t.submarineId?.name || t.speedId?.name || t.supplierId?.name || 'رحلة'}${getTripTimeStr(t.tripDate)}`
              }))}
              placeholder={trips.length > 0 ? "Select Trip" : "No trip assigned"}
              error={errors.trip}
            />
          </Block>

          {/* 2. HOTEL & DELIVERY */}
          <Block onLayout={(e) => {
            const y = e.nativeEvent.layout.y;
            fieldPositions.current['hotel'] = y;
            fieldPositions.current['roomNumber'] = y;
            fieldPositions.current['deliveryTime'] = y;
          }}>
            <View style={styles.gridRow}>
              <View style={[styles.gridCol, { width: '65%', marginBottom: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Label text={form.isPrivateAddress ? "Private Address" : "Hotel"} required />
                  <CheckboxRight 
                    label="Private Address" 
                    checked={form.isPrivateAddress} 
                    onPress={() => {
                      const price = parseFloat(form.price) || 0;
                      const paid = parseFloat(form.paid) || 0;
                      const hasNoRest = (price - paid) <= 0;
                      setForm(f => ({ 
                        ...f, 
                        isPrivateAddress: !f.isPrivateAddress, 
                        hotel: '', 
                        deliveryLocation: '', 
                        deliveryTime: hasNoRest ? '23:30' : '' 
                      }));
                    }} 
                  />
                </View>
                {form.isPrivateAddress ? (
                  <DarkInput 
                    value={form.hotel} 
                    onChangeText={(v) => set('hotel', v)} 
                    placeholder="Enter private address" 
                    icon={MapPin}
                    error={errors.hotel}
                  />
                ) : (
                  <SearchableSelect
                    value={form.hotel}
                    onSelect={(v) => {
                      const h = hotels.find(x => x.name === v);
                      const price = parseFloat(form.price) || 0;
                      const paid = parseFloat(form.paid) || 0;
                      const hasNoRest = (price - paid) <= 0;
                      setForm(f => ({ 
                        ...f, 
                        hotel: v, 
                        deliveryLocation: h?.defaultLocation || f.deliveryLocation, 
                        deliveryTime: hasNoRest ? '23:30' : (h?.defaultTime || f.deliveryTime) 
                      }));
                      setErrors(prev => ({ ...prev, hotel: undefined }));
                    }}
                    options={(Array.isArray(hotels) ? hotels : []).map(h => ({ value: h.name, label: h.name }))}
                    placeholder="Enter hotel name"
                    icon={Building}
                    error={errors.hotel}
                  />
                )}
              </View>
              <View style={[styles.gridCol, { width: '31%', marginBottom: 16 }]}>
                <Label text="Room Number" required />
                <DarkInput value={form.roomNumber} onChangeText={(v) => set('roomNumber', v)} placeholder="Enter room number" keyboardType="numeric" error={errors.roomNumber} />
              </View>
            </View>

            {/* Delivery Date */}
            <View style={[styles.gridRow, { marginBottom: 16 }]}>
              <View style={[styles.gridCol, { width: '100%' }]}>
                <Label text="Delivery Date" required />
                <View style={styles.dateToggle}>
                  <TouchableOpacity style={[styles.dateBtn, form.deliveryDate === 'today' && styles.dateBtnActive]} onPress={() => set('deliveryDate', 'today')}>
                    <Text style={[styles.dateText, form.deliveryDate === 'today' && styles.dateTextActive]}>Today</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.dateBtn, form.deliveryDate === 'tomorrow' && styles.dateBtnActive]} onPress={() => set('deliveryDate', 'tomorrow')}>
                    <Text style={[styles.dateText, form.deliveryDate === 'tomorrow' && styles.dateTextActive]}>Tomorrow</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Delivery Time & Delivery Location in ONE Row */}
            <View style={styles.gridRow}>
              <View style={[styles.gridCol, { width: '48%', marginBottom: 16 }]}>
                <Label text="Delivery Time" required />
                <TouchableOpacity 
                  activeOpacity={0.7} 
                  onPress={() => form.isPrivateAddress && setTimePickerOpen(true)}
                  style={{ width: '100%' }}
                >
                  <View pointerEvents="none">
                    <DarkInput value={form.deliveryTime} placeholder="00 : 00" style={{ textAlign: 'center' }} editable={false} error={errors.deliveryTime} />
                  </View>
                </TouchableOpacity>
              </View>
              <View style={[styles.gridCol, { width: '48%', marginBottom: 16 }]}>
                <Label text="Delivery Location" required={!form.isPrivateAddress} />
                <DarkInput value={form.deliveryLocation} onChangeText={(v) => set('deliveryLocation', v)} placeholder="Enter delivery location" icon={MapPin} editable={form.isPrivateAddress} />
              </View>
            </View>
          </Block>

          {/* 3. CLIENT INFO TOGGLES */}
          <Block>
            <View style={styles.pillsRow}>
              <TogglePill label="CLIENT NAME" active={showClient} onPress={() => setShowClient(!showClient)} />
              <TogglePill label="PHONE" active={showPhone} onPress={() => setShowPhone(!showPhone)} />
              <TogglePill label="EMAIL" active={showEmail} onPress={() => setShowEmail(!showEmail)} />
            </View>

            {(showEmail || showPhone || showClient) && (
              <View style={{
                marginTop: 16,
                flexDirection: isTablet ? 'row-reverse' : 'column',
                flexWrap: 'wrap',
                gap: 12
              }}>
                {showClient && <DarkInput value={form.clientName} onChangeText={v => set('clientName', v)} placeholder="Client Name" style={{ flex: isTablet ? 1 : undefined, minWidth: isTablet ? 150 : '100%' }} />}
                {showPhone && <DarkInput value={form.clientPhone} onChangeText={v => set('clientPhone', v)} placeholder="Phone Number" keyboardType="phone-pad" style={{ flex: isTablet ? 1 : undefined, minWidth: isTablet ? 150 : '100%' }} />}
                {showEmail && <DarkInput value={form.clientEmail} onChangeText={v => set('clientEmail', v)} placeholder="Email Address" keyboardType="email-address" style={{ flex: isTablet ? 1 : undefined, minWidth: isTablet ? 150 : '100%' }} />}
              </View>
            )}
          </Block>

          {/* 4. FINANCE */}
          <Block onLayout={(e) => {
            const y = e.nativeEvent.layout.y;
            fieldPositions.current['paymentMethod'] = y;
            fieldPositions.current['price'] = y;
          }}>
            {/* Row 1: Payment Method and Currency in ONE row */}
            <View style={[styles.gridRow, { alignItems: 'flex-end', marginBottom: 16 }]}>
              <View style={[styles.gridCol, { width: '58%' }]}>
                <Label text="PAYMENT METHOD" required />
                <DarkSelect 
                  value={form.paymentMethod} 
                  onSelect={v => {
                    const price = parseFloat(form.price) || 0;
                    const paid = parseFloat(form.paid) || 0;
                    const hasNoRest = (price - paid) <= 0;
                    const selectedHotel = (Array.isArray(hotels) ? hotels : []).find(h => h.name === form.hotel);
                    setForm(f => ({
                      ...f,
                      paymentMethod: v,
                      deliveryTime: hasNoRest ? '23:30' : (selectedHotel?.defaultTime || '')
                    }));
                    setErrors(prev => ({ ...prev, paymentMethod: undefined }));
                  }} 
                  options={(Array.isArray(paymentMethods) ? paymentMethods : []).map(p => ({ value: p._id, label: p.name }))} 
                  error={errors.paymentMethod} 
                  style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} 
                />
              </View>
              <View style={[styles.gridCol, { width: '38%' }]}>
                <Label text="CURRENCY" />
                <DarkSelect value={form.currency} onSelect={v => set('currency', v)} options={[
                  { value: 'USD', label: 'USD' },
                  { value: 'EGP', label: 'EGP' },
                  ...(Array.isArray(rates) ? rates : [])
                    .filter(r => r.currency !== 'USD' && r.currency !== 'EGP')
                    .map(r => ({ value: r.currency, label: r.currency }))
                ]} style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} />
              </View>
            </View>

            {/* Row 2: Price, Paid, and Remaining in ONE row */}
            <View style={[styles.gridRow, { alignItems: 'flex-end' }]}>
              <View style={[styles.gridCol, { width: '31%', marginBottom: 16 }]}>
                <Label text="PRICE" required />
                <DarkInput
                  value={form.price}
                  onChangeText={v => {
                    const newPrice = isNaN(parseFloat(v)) ? 0 : parseFloat(v);
                    const currentPaid = isNaN(parseFloat(form.paid)) ? 0 : parseFloat(form.paid);
                    const finalPaid = currentPaid > newPrice ? newPrice : currentPaid;
                    const hasNoRest = (newPrice - finalPaid) <= 0;
                    const selectedHotel = (Array.isArray(hotels) ? hotels : []).find(h => h.name === form.hotel);
                    setForm(f => ({
                      ...f,
                      price: v,
                      paid: currentPaid > newPrice ? String(newPrice) : f.paid,
                      deliveryTime: hasNoRest ? '23:30' : (selectedHotel?.defaultTime || (f.isPrivateAddress ? '' : f.deliveryTime))
                    }));
                  }}
                  placeholder="Price" icon={DollarSign} keyboardType="decimal-pad" error={errors.price} style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }}
                />
              </View>
              <View style={[styles.gridCol, { width: '31%', marginBottom: 16 }]}>
                <Label text="PAID" />
                <DarkInput
                  value={form.paid}
                  onChangeText={v => {
                    const maxPrice = parseFloat(form.price) || 0;
                    const currentPaid = parseFloat(v) || 0;
                    const finalPaid = currentPaid > maxPrice ? maxPrice : (v === '' ? 0 : currentPaid);
                    const hasNoRest = (maxPrice - finalPaid) <= 0;
                    const selectedHotel = (Array.isArray(hotels) ? hotels : []).find(h => h.name === form.hotel);
                    setForm(f => ({
                      ...f,
                      paid: currentPaid > maxPrice ? String(maxPrice) : v,
                      deliveryTime: hasNoRest ? '23:30' : (selectedHotel?.defaultTime || (f.isPrivateAddress ? '' : f.deliveryTime))
                    }));
                  }}
                  placeholder="Paid" icon={Check} keyboardType="decimal-pad" style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }}
                />
              </View>
              <View style={[styles.gridCol, { width: '31%', marginBottom: 16 }]}>
                <Label text="REMAINING" />
                <View style={[styles.inputContainer, { backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }]}>
                  <AlertCircle size={16} color={THEME.warning} style={styles.inputIconLeft} />
                  <TextInput style={[styles.input, { color: THEME.text, textAlign: 'right', fontWeight: 'bold' }]} value={String(Math.max(0, (parseFloat(form.price) || 0) - (parseFloat(form.paid) || 0)))} editable={false} />
                </View>
              </View>
            </View>

            <View
              onLayout={(e) => {
                const y = e.nativeEvent.layout.y;
                fieldPositions.current['tour'] = y;
                fieldPositions.current['guidePercentage'] = y;
              }}
              style={{ borderTopWidth: 1, borderTopColor: THEME.border, marginTop: 16, paddingTop: 16 }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 12 }}>
                <Label text="ADDITIONAL INFORMATION" />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-start', gap: 24, flexWrap: 'wrap', marginBottom: 12 }}>
                <CheckboxRight label="Tour" checked={includeTour} onPress={() => {
                  setIncludeTour(!includeTour);
                  if (includeTour) set('tour', '');
                }} />
                <CheckboxRight label="Guide" checked={includeGuide} onPress={() => {
                  setIncludeGuide(!includeGuide);
                  if (includeGuide) set('guidePercentage', '');
                }} />
              </View>

              {includeTour && (
                <View style={{ marginBottom: 16 }}>
                  <Label text="Tour" required />
                  <SearchableSelect
                    label="Tour"
                    value={form.tour}
                    onSelect={v => set('tour', v)}
                    options={(Array.isArray(tours) ? tours : []).map(t => ({
                      value: t._id,
                      label: `${t.name || ''}${t.percentage !== undefined && t.percentage !== null ? ` (${t.percentage}%)` : ''}`
                    }))}
                    placeholder="Select Tour"
                    error={errors.tour}
                  />
                </View>
              )}

              {includeGuide && (
                <View style={{ marginBottom: 16 }}>
                  <Label text="Guide Commission %" required />
                  <DarkInput
                    value={form.guidePercentage}
                    onChangeText={v => set('guidePercentage', v)}
                    placeholder="Enter guide percentage (e.g. 10)"
                    keyboardType="numeric"
                    error={errors.guidePercentage}
                  />
                </View>
              )}
            </View>
          </Block>

          {/* 5. DELIVERY METHODS */}
          <Block>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 16 }}>
              <Text style={{ color: THEME.text, fontSize: 12, fontWeight: '700' }}>Delivery Methods</Text>
            </View>
            <View style={{ flexDirection: 'column', gap: 12 }}>
              {/* Row 1: Photo & Video */}
              <View style={styles.gridRow}>
                {[
                  { key: 'photo', label: 'Photo' },
                  { key: 'video', label: 'Video' }
                ].map(({ key, label }) => {
                  const method = form.deliveryMethods[key] || { enabled: false };
                  const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit' && key !== 'photo';
                  return (
                    <View key={key} style={[styles.methodBox, { width: '48%', flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 10, minHeight: 48, justifyContent: 'center' }]}>
                      <TouchableOpacity style={{ paddingVertical: 2 }} onPress={() => toggleDelivery(key)}>
                        <CheckboxRight label={label} checked={!!method.enabled} onPress={() => toggleDelivery(key)} />
                      </TouchableOpacity>
                      {showQuantity && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: 10, color: THEME.textMuted, fontWeight: '600' }}>Qty</Text>
                          <TextInput
                            style={{ width: 50, height: 32, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 6, textAlign: 'center', color: THEME.text, fontSize: 14, fontWeight: '700', paddingVertical: 0 }}
                            keyboardType="numeric"
                            value={String(method.quantity || '')}
                            onChangeText={(v) => updateDeliveryQuantity(key, v)}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Row 2: Link, USB, CD */}
              <View style={styles.gridRow}>
                {[
                  { key: 'link', label: 'Link' },
                  { key: 'usb', label: 'USB' },
                  { key: 'cd', label: 'CD' }
                ].map(({ key, label }) => {
                  const method = form.deliveryMethods[key] || { enabled: false };
                  const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit';
                  return (
                    <View key={key} style={[styles.methodBox, { width: '31%', flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 10, minHeight: 48, justifyContent: 'center' }]}>
                      <TouchableOpacity style={{ paddingVertical: 2 }} onPress={() => toggleDelivery(key)}>
                        <CheckboxRight label={label} checked={!!method.enabled} onPress={() => toggleDelivery(key)} />
                      </TouchableOpacity>
                      {showQuantity && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: 10, color: THEME.textMuted, fontWeight: '600' }}>Qty</Text>
                          <TextInput
                            style={{ width: 50, height: 32, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 6, textAlign: 'center', color: THEME.text, fontSize: 14, fontWeight: '700', paddingVertical: 0 }}
                            keyboardType="numeric"
                            value={String(method.quantity || '')}
                            onChangeText={(v) => updateDeliveryQuantity(key, v)}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Row 3: Book & Print */}
              <View style={styles.gridRow}>
                {[
                  { key: 'photoBook', label: 'Book' },
                  { key: 'print', label: 'Print' }
                ].map(({ key, label }) => {
                  const method = form.deliveryMethods[key] || { enabled: false };
                  const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit';
                  return (
                    <View key={key} style={[styles.methodBox, { width: '48%', flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 10, minHeight: 48, justifyContent: 'center' }]}>
                      <TouchableOpacity style={{ paddingVertical: 2 }} onPress={() => toggleDelivery(key)}>
                        <CheckboxRight label={label} checked={!!method.enabled} onPress={() => toggleDelivery(key)} />
                      </TouchableOpacity>
                      {showQuantity && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: 10, color: THEME.textMuted, fontWeight: '600' }}>Qty</Text>
                          <TextInput
                            style={{ width: 50, height: 32, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 6, textAlign: 'center', color: THEME.text, fontSize: 14, fontWeight: '700', paddingVertical: 0 }}
                            keyboardType="numeric"
                            value={String(method.quantity || '')}
                            onChangeText={(v) => updateDeliveryQuantity(key, v)}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Row 4: Big Frame & Small Frame */}
              <View style={styles.gridRow}>
                {[
                  { key: 'bigFrame', label: 'Big Frame' },
                  { key: 'smallFrame', label: 'Small Frame' }
                ].map(({ key, label }) => {
                  const method = form.deliveryMethods[key] || { enabled: false };
                  const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit';
                  return (
                    <View key={key} style={[styles.methodBox, { width: '48%', flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 10, minHeight: 48, justifyContent: 'center' }]}>
                      <TouchableOpacity style={{ paddingVertical: 2 }} onPress={() => toggleDelivery(key)}>
                        <CheckboxRight label={label} checked={!!method.enabled} onPress={() => toggleDelivery(key)} />
                      </TouchableOpacity>
                      {showQuantity && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: 10, color: THEME.textMuted, fontWeight: '600' }}>Qty</Text>
                          <TextInput
                            style={{ width: 50, height: 32, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 6, textAlign: 'center', color: THEME.text, fontSize: 14, fontWeight: '700', paddingVertical: 0 }}
                            keyboardType="numeric"
                            value={String(method.quantity || '')}
                            onChangeText={(v) => updateDeliveryQuantity(key, v)}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Row 5: Edit & Mug */}
              <View style={styles.gridRow}>
                {[
                  { key: 'edit', label: 'Edit' },
                  { key: 'mug', label: 'Mug' }
                ].map(({ key, label }) => {
                  const method = form.deliveryMethods[key] || { enabled: false };
                  const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit';
                  return (
                    <View key={key} style={[styles.methodBox, { width: '48%', flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: 10, minHeight: 48, justifyContent: 'center' }]}>
                      <TouchableOpacity style={{ paddingVertical: 2 }} onPress={() => toggleDelivery(key)}>
                        <CheckboxRight label={label} checked={!!method.enabled} onPress={() => toggleDelivery(key)} />
                      </TouchableOpacity>
                      {showQuantity && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: 10, color: THEME.textMuted, fontWeight: '600' }}>Qty</Text>
                          <TextInput
                            style={{ width: 50, height: 32, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 6, textAlign: 'center', color: THEME.text, fontSize: 14, fontWeight: '700', paddingVertical: 0 }}
                            keyboardType="numeric"
                            value={String(method.quantity || '')}
                            onChangeText={(v) => updateDeliveryQuantity(key, v)}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          </Block>

          {/* 6. NOTE */}
          <Block>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top', textAlign: 'left', color: THEME.text }]}
              placeholder="Add a note for this ticket (optional)..."
              placeholderTextColor={THEME.textMuted}
              multiline
              value={form.note}
              onChangeText={v => set('note', v)}
            />
          </Block>

          {/* SUBMIT */}
          <View style={{ alignItems: 'flex-start', marginTop: 16 }}>
            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>ADD TICKET</Text>}
            </TouchableOpacity>
          </View>

        </ScrollView>

        {/* NO TRIPS MODAL */}
        <Modal visible={showNoTripsModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={{ color: THEME.text, fontSize: 16, fontWeight: '700' }}>Attention</Text>
              </View>
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <CalendarX size={48} color={THEME.warning} style={{ marginBottom: 16 }} />
                <Text style={{ color: THEME.textMuted, fontSize: 14, textAlign: 'center', marginBottom: 24 }}>
                  There are no trips assigned to you today
                </Text>
                <TouchableOpacity style={styles.submitBtn} onPress={() => { setShowNoTripsModal(false); router.replace('/(tabs)'); }}>
                  <Text style={styles.submitText}>OK</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* CUSTOM ALERT MODAL */}
        <CustomAlertModal
          config={alertConfig}
          onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
        />

        {/* CUSTOM CONFIRM MODAL */}
        <CustomConfirmModal
          config={confirmConfig}
          onClose={() => setConfirmConfig(prev => ({ ...prev, visible: false }))}
        />

        {/* CUSTOM TOAST SYSTEM */}
        <ToastBanner toast={toast} />
      </KeyboardAvoidingView>
      {printTicket && (
        <PrinterModal
          ticket={printTicket}
          onClose={() => {
            setPrintTicket(null);
            router.replace('/(tabs)');
          }}
        />
      )}

      {timePickerOpen && (
        <TimePickerModal
          visible={timePickerOpen}
          initialTime={form.deliveryTime}
          onSelect={(t) => set('deliveryTime', t)}
          onClose={() => setTimePickerOpen(false)}
        />
      )}
    </SafeAreaView>
  );
}

