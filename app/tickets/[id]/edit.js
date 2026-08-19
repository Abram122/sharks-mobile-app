import { useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Platform, KeyboardAvoidingView, Dimensions, useWindowDimensions, DeviceEventEmitter } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ticketService, tripService, tourService, paymentMethodService, currencyService, hotelService } from '../../../src/services/services';
import { addToQueue, updateQueueItem, cacheFormData, getCachedFormData, getCachedTickets, getQueue } from '../../../src/services/offlineStorage';
import * as Network from 'expo-network';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { MapPin, Building, Check, AlertCircle, DollarSign, Edit } from 'lucide-react-native';
import SubHeader from '../../../src/components/SubHeader';
import PremiumLoadingScreen from '../../../src/components/PremiumLoadingScreen';

import {
  Block, Label, DarkInput, DarkSelect, SearchableSelect,
  TogglePill, CheckboxRight, CustomAlertModal, CustomConfirmModal,
  ToastBanner, TimePickerModal
} from '../../../src/components/TicketFormComponents';
import { getCachedTicketStyles } from '../../../src/theme/ticketStyles';


const { width } = Dimensions.get('window');
const isMobile = width < 768;

export default function EditTicketScreen() {
  const { id } = useLocalSearchParams();
  const { THEME, themeName, toggleTheme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  const isTablet = width >= 600;
  const { user } = useAuth();
  
  const [fetching, setFetching] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isLocalOfflineTicket, setIsLocalOfflineTicket] = useState(false);
  const [offlineQueueId, setOfflineQueueId] = useState(null);
  const [ticket, setTicket] = useState(null);
  
  const [trips, setTrips] = useState([]);
  const [tours, setTours] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [rates, setRates] = useState([]);
  const [hotels, setHotels] = useState([]);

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
    deliveryTime: '',
    deliveryDate: 'today',
    guidePercentage: '',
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

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleDelivery = (key) => setForm(f => {
    const currentlyEnabled = f.deliveryMethods[key]?.enabled;
    const isLinkOrVideo = key === 'link' || key === 'video';
    return {
      ...f,
      deliveryMethods: {
        ...f.deliveryMethods,
        [key]: {
          enabled: !currentlyEnabled,
          quantity: !currentlyEnabled && !isLinkOrVideo ? '1' : f.deliveryMethods[key]?.quantity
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

  useEffect(() => {
    const loadData = async () => {
      setFetching(true);
      try {
        const online = (await Network.getNetworkStateAsync()).isConnected;
        
        let loadedTrips = [];
        let loadedTours = [];
        let loadedPms = [];
        let loadedRates = [];
        let loadedHotels = [];

        if (online) {
          try {
            const [tripsRes, toursRes, pmRes, ratesRes, hotelsRes] = await Promise.all([
              tripService.getToday(),
              tourService.getAll(),
              paymentMethodService.getAll(),
              currencyService.getRates(),
              hotelService.getAll(),
            ]);
            loadedTrips = Array.isArray(tripsRes.data?.data) ? tripsRes.data.data : [];
            loadedTours = Array.isArray(toursRes.data?.data) ? toursRes.data.data : [];
            loadedPms = Array.isArray(pmRes.data?.data) ? pmRes.data.data : [];
            loadedRates = Array.isArray(ratesRes.data?.data) ? ratesRes.data.data : [];
            loadedHotels = Array.isArray(hotelsRes.data?.data) ? hotelsRes.data.data : [];

            setTrips(loadedTrips);
            setTours(loadedTours);
            setPaymentMethods(loadedPms);
            setRates(loadedRates);
            setHotels(loadedHotels);

            await cacheFormData('trips', loadedTrips);
            await cacheFormData('tours', loadedTours);
            await cacheFormData('paymentMethods', loadedPms);
            await cacheFormData('rates', loadedRates);
            await cacheFormData('hotels', loadedHotels);
          } catch (apiErr) {
            console.warn('[EditTicket] Online fetch failed, falling back to cache:', apiErr.message);
            const cachedTrips = await getCachedFormData('trips');
            const todayDateStr = new Date().toLocaleDateString('en-CA');
            loadedTrips = (Array.isArray(cachedTrips) ? cachedTrips : []).filter(t => !t.tripDate || new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
            loadedTours = Array.isArray(await getCachedFormData('tours')) ? await getCachedFormData('tours') : [];
            loadedPms = Array.isArray(await getCachedFormData('paymentMethods')) ? await getCachedFormData('paymentMethods') : [];
            loadedRates = Array.isArray(await getCachedFormData('rates')) ? await getCachedFormData('rates') : [];
            loadedHotels = Array.isArray(await getCachedFormData('hotels')) ? await getCachedFormData('hotels') : [];

            setTrips(loadedTrips);
            setTours(loadedTours);
            setPaymentMethods(loadedPms);
            setRates(loadedRates);
            setHotels(loadedHotels);
          }
        } else {
          const cachedTrips = await getCachedFormData('trips');
          const todayDateStr = new Date().toLocaleDateString('en-CA');
          loadedTrips = (Array.isArray(cachedTrips) ? cachedTrips : []).filter(t => !t.tripDate || new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
          loadedTours = Array.isArray(await getCachedFormData('tours')) ? await getCachedFormData('tours') : [];
          loadedPms = Array.isArray(await getCachedFormData('paymentMethods')) ? await getCachedFormData('paymentMethods') : [];
          loadedRates = Array.isArray(await getCachedFormData('rates')) ? await getCachedFormData('rates') : [];
          loadedHotels = Array.isArray(await getCachedFormData('hotels')) ? await getCachedFormData('hotels') : [];

          setTrips(loadedTrips);
          setTours(loadedTours);
          setPaymentMethods(loadedPms);
          setRates(loadedRates);
          setHotels(loadedHotels);
        }

        // Fetch target Ticket details for edit mode
        let t = null;
        if (String(id).startsWith('offline_')) {
          setIsLocalOfflineTicket(true);
          const qId = String(id).replace('offline_', '');
          setOfflineQueueId(qId);
          const queue = await getQueue();
          const qItem = queue.find(x => String(x.id) === String(qId));
          if (qItem) {
            t = { ...qItem.data, _id: id, isOfflinePending: true };
          }
        } else {
          if (online) {
            try {
              const ticketRes = await ticketService.getById(id);
              t = ticketRes.data?.data;
            } catch (ticketErr) {
              console.warn('[EditTicket] Failed to fetch ticket from online API:', ticketErr.message);
            }
          }

          if (!t) {
            const cachedTickets = await getCachedTickets();
            t = cachedTickets.find(x => String(x._id) === String(id));
          }
        }

        if (!t) {
          throw new Error('Ticket not found in local cache or online server.');
        }
        
        setTicket(t);
        
        // Initialize dynamic UI toggles based on retrieved data
        if (t.clientName) setShowClient(true);
        if (t.clientPhone) setShowPhone(true);
        if (t.clientEmail || t.includeEmail) setShowEmail(true);
        if (t.guidePercentage && t.guidePercentage > 0) setIncludeGuide(true);
        if (t.tour) setIncludeTour(true);

        const mergedDeliveryMethods = {
          link: { enabled: !!t.deliveryMethods?.link?.enabled, quantity: t.deliveryMethods?.link?.quantity || 1 },
          usb: { enabled: !!t.deliveryMethods?.usb?.enabled, quantity: t.deliveryMethods?.usb?.quantity || 1 },
          cd: { enabled: !!t.deliveryMethods?.cd?.enabled, quantity: t.deliveryMethods?.cd?.quantity || 1 },
          smallFrame: { enabled: !!t.deliveryMethods?.smallFrame?.enabled, quantity: t.deliveryMethods?.smallFrame?.quantity || 1 },
          bigFrame: { enabled: !!t.deliveryMethods?.bigFrame?.enabled, quantity: t.deliveryMethods?.bigFrame?.quantity || 1 },
          photoBook: { enabled: !!t.deliveryMethods?.photoBook?.enabled, quantity: t.deliveryMethods?.photoBook?.quantity || 1 },
          photoOnly: { enabled: !!t.deliveryMethods?.photoOnly?.enabled, quantity: t.deliveryMethods?.photoOnly?.quantity || 1 },
          print: { enabled: !!t.deliveryMethods?.print?.enabled, quantity: t.deliveryMethods?.print?.quantity || 1 },
          mug: { enabled: !!t.deliveryMethods?.mug?.enabled, quantity: t.deliveryMethods?.mug?.quantity || 1 },
          edit: { enabled: !!t.deliveryMethods?.edit?.enabled, quantity: t.deliveryMethods?.edit?.quantity || 1 },
          video: { enabled: !!t.hasVideo },
        };

        setForm({
          trip: t.trip?._id || t.trip || '',
          hotel: t.hotel || '',
          isPrivateAddress: t.isPrivateAddress || false,
          roomNumber: t.roomNumber || '',
          clientName: t.clientName || '',
          clientPhone: t.clientPhone || '',
          clientEmail: t.clientEmail || '',
          price: String(t.price || ''),
          paid: String(t.paid || ''),
          currency: t.currency || 'USD',
          paymentMethod: t.paymentMethod?._id || t.paymentMethod || '',
          deliveryLocation: t.deliveryLocation || '',
          deliveryTime: t.deliveryTime || '',
          deliveryDate: t.deliveryDate || 'today',
          guidePercentage: t.guidePercentage ? String(t.guidePercentage) : '',
          tour: t.tour?._id || t.tour || '',
          note: t.note || '',
          deliveryMethods: mergedDeliveryMethods,
        });

      } catch (err) {
        console.warn('[EditTicket] Load error:', err.message);
        showAlert('Error', 'Failed to load ticket data: ' + err.message, 'error', () => {
          router.replace('/(tabs)');
        });
      } finally {
        setFetching(false);
      }
    };
    loadData();
  }, [id]);

  const handleSubmit = async () => {
    // 1. Validate required fields
    const missingFields = [];
    if (!form.trip) missingFields.push('Trip Selection');
    if (!form.hotel) missingFields.push('Hotel');
    if (!form.roomNumber) missingFields.push('Room Number');
    if (!form.deliveryTime) missingFields.push('Delivery Time');
    if (!form.paymentMethod) missingFields.push('Payment Method');
    if (!form.price) missingFields.push('Price');
    if (includeTour && !form.tour) missingFields.push('Selected Tour');
    if (includeGuide && !form.guidePercentage) missingFields.push('Guide Commission %');

    if (missingFields.length > 0) {
      showAlert(
        'Required Fields',
        `Please fill in all required fields:\n• ${missingFields.join('\n• ')}`,
        'warning'
      );
      return;
    }

    const selectedTripObj = trips.find(t => t._id === form.trip);
    if (!selectedTripObj) { 
      showAlert('Attention', 'Selected trip not found', 'warning'); 
      return; 
    }

    // Format tripTime from selected trip date
    const tripDate = new Date(selectedTripObj.tripDate);
    let tripTime = '-';
    if (!isNaN(tripDate.getTime())) {
      const hours = String(tripDate.getHours()).padStart(2, '0');
      const minutes = String(tripDate.getMinutes()).padStart(2, '0');
      tripTime = `${hours}:${minutes}`;
    }

    // Format delivery methods with quantities for Zod validation compatibility
    const formattedDeliveryMethods = {
      cd: { enabled: !!form.deliveryMethods?.cd?.enabled, quantity: form.deliveryMethods?.cd?.quantity || 0 },
      usb: { enabled: !!form.deliveryMethods?.usb?.enabled, quantity: form.deliveryMethods?.usb?.quantity || 0 },
      link: { enabled: !!form.deliveryMethods?.link?.enabled, quantity: form.deliveryMethods?.link?.quantity || 1 },
      edit: { enabled: !!form.deliveryMethods?.edit?.enabled, quantity: form.deliveryMethods?.edit?.quantity || 1 },
      bigFrame: { enabled: !!form.deliveryMethods?.bigFrame?.enabled, quantity: form.deliveryMethods?.bigFrame?.quantity || 0 },
      smallFrame: { enabled: !!form.deliveryMethods?.smallFrame?.enabled, quantity: form.deliveryMethods?.smallFrame?.quantity || 0 },
      photoBook: { enabled: !!form.deliveryMethods?.photoBook?.enabled, quantity: form.deliveryMethods?.photoBook?.quantity || 0 },
      mug: { enabled: !!form.deliveryMethods?.mug?.enabled, quantity: form.deliveryMethods?.mug?.quantity || 0 },
      print: { enabled: !!form.deliveryMethods?.print?.enabled, quantity: form.deliveryMethods?.print?.quantity || 0 },
      // Bug fix: form state stores this field as 'photoOnly' (mapped from server), not 'photo'
      photoOnly: { enabled: !!form.deliveryMethods?.photoOnly?.enabled, quantity: form.deliveryMethods?.photoOnly?.quantity || 0 },
    };

    const hasVideo = !!form.deliveryMethods?.video?.enabled;

    const egpRate = rates.find((r) => r.currency === form.currency)?.rateToEGP || 1;
    const priceInEGP = (parseFloat(form.price) || 0) * egpRate;
    const rest = (parseFloat(form.price) || 0) - (parseFloat(form.paid) || 0);

    const payload = {
      ...form,
      includeEmail: showEmail,
      isPrivateAddress: form.isPrivateAddress,
      price: parseFloat(form.price) || 0,
      paid: parseFloat(form.paid) || 0,
      priceInEGP,
      rest: Math.max(0, rest),
      tripTime,
      deliveryMethods: formattedDeliveryMethods,
      hasVideo,
      // Format tour and guidePercentage correctly to avoid Zod schema validation errors
      tour: includeTour && form.tour ? form.tour : null,
      guidePercentage: includeGuide && form.guidePercentage ? parseFloat(form.guidePercentage) || 0 : 0,
    };

    setLoading(true);
    try {
      if (isLocalOfflineTicket && offlineQueueId) {
        // Bug fix: use the updateQueueItem() helper instead of writing AsyncStorage directly
        const queue = await getQueue();
        const qItem = queue.find(x => String(x.id) === String(offlineQueueId));
        if (qItem) {
          await updateQueueItem(offlineQueueId, { data: { ...qItem.data, ...payload } });
          showToast('Ticket updated in offline queue!', 'success');
          DeviceEventEmitter.emit('onTicketSaved');
          setTimeout(() => {
            router.replace('/(tabs)');
          }, 1500);
        } else {
          throw new Error('Offline ticket not found in queue.');
        }
      } else {
        const online = (await Network.getNetworkStateAsync()).isConnected;
        if (online) {
          await ticketService.update(id, payload);
          showToast('Ticket updated successfully!', 'success');
          setTimeout(() => {
            router.replace('/(tabs)');
          }, 1500);
        } else {
          await addToQueue({ type: 'UPDATE', targetId: id, data: payload });
          showToast('Saved offline. Will sync when online.', 'info');
          DeviceEventEmitter.emit('onTicketSaved');
          setTimeout(() => {
            router.replace('/(tabs)');
          }, 1500);
        }
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.response?.data?.error || err.message;
      console.error('[EditTicket] Submit error details:', err.response?.data || err);
      showAlert('Error', errorMsg, 'error');
    } finally {
      setLoading(false);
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
    : (ticket ? `${ticket.boatName || ticket.trip?.boatId?.name || 'رحلة'}${ticket.tripTime ? ` - ${ticket.tripTime}` : ''}` : 'No trip assigned');

  if (fetching) {
    return <PremiumLoadingScreen subtitle="جاري استرجاع تفاصيل التذكرة..." />;
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      
      {/* STANDARDIZED SUB HEADER */}
      <SubHeader
        title="تعديل التذكرة"
        subtitle="تعديل تفاصيل التذكرة وتحديثها"
        icon={Edit}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* 1. TRIP SELECTION */}
        <Block style={{ borderColor: THEME.border, borderWidth: 1, backgroundColor: 'transparent' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 8 }}>
            <Label text="TRIP SELECTION" required />
          </View>
          <View style={[styles.inputContainer, { backgroundColor: THEME.bg }]}>
            <MapPin size={16} color={THEME.primary} style={styles.inputIconLeft} />
            <TextInput 
              style={[styles.input, { color: THEME.text, fontWeight: '700', paddingLeft: 36, textAlign: 'left' }]} 
              value={tripLabel}
              editable={false}
            />
          </View>
        </Block>

        {/* 2. HOTEL & DELIVERY */}
        <Block>
          <View style={styles.gridRow}>
            <View style={[styles.gridCol, { width: isTablet ? '68%' : '100%', marginBottom: 16 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Label text={form.isPrivateAddress ? "Private Address" : "Hotel"} required />
                <CheckboxRight 
                  label="Private Address" 
                  checked={form.isPrivateAddress} 
                  onPress={() => setForm(f => ({ ...f, isPrivateAddress: !f.isPrivateAddress, hotel: '', deliveryLocation: '', deliveryTime: '' }))} 
                />
              </View>
              {form.isPrivateAddress ? (
                <DarkInput 
                  value={form.hotel} 
                  onChangeText={(v) => set('hotel', v)} 
                  placeholder="Enter private address" 
                  icon={MapPin} 
                />
              ) : (
                <SearchableSelect 
                  value={form.hotel} 
                  onSelect={(v) => {
                    const h = hotels.find(x => x.name === v);
                    setForm(f => ({ ...f, hotel: v, deliveryLocation: h?.defaultLocation || f.deliveryLocation, deliveryTime: h?.defaultTime || f.deliveryTime }));
                  }} 
                  options={(Array.isArray(hotels) ? hotels : []).map(h => ({ value: h.name, label: h.name }))}
                  placeholder="Enter hotel name"
                  icon={Building}
                />
              )}
            </View>
            <View style={[styles.gridCol, { width: isTablet ? '28%' : '100%', marginBottom: 16 }]}>
              <Label text="Room Number" required />
              <DarkInput value={form.roomNumber} onChangeText={(v) => set('roomNumber', v)} placeholder="Enter room number" keyboardType="numeric" />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={[styles.gridCol, { width: isTablet ? '31%' : '100%', marginBottom: 16 }]}>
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
            <View style={[styles.gridCol, { width: isTablet ? '31%' : '100%', marginBottom: 16 }]}>
              <Label text="Delivery Time" required />
              <TouchableOpacity 
                activeOpacity={0.7} 
                onPress={() => form.isPrivateAddress && setTimePickerOpen(true)}
                style={{ width: '100%' }}
              >
                <View pointerEvents="none">
                  <DarkInput value={form.deliveryTime} placeholder="00 : 00" style={{ textAlign: 'center' }} editable={false} />
                </View>
              </TouchableOpacity>
            </View>
            <View style={[styles.gridCol, { width: isTablet ? '31%' : '100%', marginBottom: 16 }]}>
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
        <Block>
          <View style={[styles.gridRow, { alignItems: 'flex-end' }]}>
            <View style={[styles.gridCol, { width: isTablet ? '30%' : '100%', marginBottom: 16 }]}>
              <Label text="PAYMENT METHOD" required />
              <DarkSelect value={form.paymentMethod} onSelect={v => set('paymentMethod', v)} options={(Array.isArray(paymentMethods) ? paymentMethods : []).map(p => ({value: p._id, label: p.name}))} style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} />
            </View>
            <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
              <Label text="CURRENCY" />
              <DarkSelect value={form.currency} onSelect={v => set('currency', v)} options={[
                { value: 'USD', label: 'USD' },
                { value: 'EGP', label: 'EGP' },
                ...(Array.isArray(rates) ? rates : [])
                  .filter(r => r.currency !== 'USD' && r.currency !== 'EGP')
                  .map(r => ({ value: r.currency, label: r.currency }))
              ]} style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} />
            </View>
            <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
              <Label text="PRICE" required />
              <DarkInput 
                value={form.price} 
                onChangeText={v => {
                  set('price', v);
                  const newPrice = parseFloat(v) || 0;
                  const currentPaid = parseFloat(form.paid) || 0;
                  if (currentPaid > newPrice) {
                    set('paid', String(newPrice));
                  }
                }} 
                placeholder="Price" icon={DollarSign} keyboardType="decimal-pad" style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} 
              />
            </View>
            <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
              <Label text="PAID" />
              <DarkInput 
                value={form.paid} 
                onChangeText={v => {
                  const maxPrice = parseFloat(form.price) || 0;
                  const currentPaid = parseFloat(v) || 0;
                  if (currentPaid > maxPrice) {
                    set('paid', String(maxPrice));
                  } else {
                    set('paid', v);
                  }
                }} 
                placeholder="Paid" icon={Check} keyboardType="decimal-pad" style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} 
              />
            </View>
            <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
              <Label text="REMAINING" />
              <View style={[styles.inputContainer, { backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }]}>
                <AlertCircle size={16} color={THEME.warning} style={styles.inputIconLeft} />
                <TextInput style={[styles.input, { color: THEME.text, textAlign: 'right', fontWeight: 'bold' }]} value={String(Math.max(0, (parseFloat(form.price)||0) - (parseFloat(form.paid)||0)))} editable={false} />
              </View>
            </View>
          </View>
          
          <View style={{ borderTopWidth: 1, borderTopColor: THEME.border, marginTop: 16, paddingTop: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 12 }}>
              <Label text="ADDITIONAL INFORMATION" />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', gap: 24, flexWrap: 'wrap', marginBottom: 12 }}>
              <CheckboxRight label="Guide" checked={includeGuide} onPress={() => {
                setIncludeGuide(!includeGuide);
                if (includeGuide) set('guidePercentage', '');
              }} />
              <CheckboxRight label="Tour" checked={includeTour} onPress={() => {
                setIncludeTour(!includeTour);
                if (includeTour) set('tour', '');
              }} />
            </View>

            {includeTour && (
              <View style={{ marginBottom: 16 }}>
                <Label text="Tour" required />
                <DarkSelect 
                  value={form.tour} 
                  onSelect={v => set('tour', v)} 
                  options={(Array.isArray(tours) ? tours : []).map(t => ({ value: t._id, label: `${t.name} (${t.percentage}%)` }))} 
                  placeholder="Select Tour"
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
            {[
              { key: 'cd', label: 'CD' },
              { key: 'usb', label: 'USB' },
              { key: 'photoBook', label: 'Photo Book' },
              { key: 'bigFrame', label: 'Big Frame' },
              { key: 'smallFrame', label: 'Small Frame' },
              { key: 'mug', label: 'Mug' },
              { key: 'print', label: 'Print' },
              { key: 'photo', label: 'Photo' },
              { key: 'link', label: 'Link' },
              { key: 'edit', label: 'Edit' },
              { key: 'video', label: 'Video' }
            ].map(({ key, label }) => {
              const method = form.deliveryMethods[key] || { enabled: false };
              const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit';
              return (
                <View key={key} style={[styles.methodBox, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
                  <TouchableOpacity style={{ paddingVertical: 4 }} onPress={() => toggleDelivery(key)}>
                    <CheckboxRight label={label} checked={method.enabled} onPress={() => toggleDelivery(key)} />
                  </TouchableOpacity>
                  {showQuantity && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 12, marginTop: 4 }}>
                      <Text style={{ fontSize: 12, color: THEME.textMuted, fontWeight: '600' }}>Quantity</Text>
                        <TextInput
                          style={{ width: 100, height: 40, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 8, textAlign: 'center', color: THEME.text, fontSize: 16, fontWeight: '700', paddingVertical: 0 }}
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
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>SAVE CHANGES</Text>}
          </TouchableOpacity>
        </View>

      </ScrollView>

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

      {timePickerOpen && (
        <TimePickerModal
          visible={timePickerOpen}
          initialTime={form.deliveryTime}
          onSelect={(t) => set('deliveryTime', t)}
          onClose={() => setTimePickerOpen(false)}
        />
      )}
    </KeyboardAvoidingView>
  );
}


