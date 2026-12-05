import { useCallback, useEffect, useRef, useState } from 'react';
import Ionicons from '@react-native-vector-icons/ionicons';
import * as ImagePicker from 'expo-image-picker';
import {
    ActivityIndicator,
    Alert,
    Image,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import { editPlant, getPlantById } from '../services/plantService';
import { uploadPlantPhoto, deletePlantPhoto, deletePlantPhotoByUrl } from '../services/photoService';
import { schedulePlantReminder } from '../services/notificationService';

import useForm from '../hooks/useForm';
import useKeyboardAwareScroll from '../hooks/useKeyboardAwareScroll';

import { getLastWatered } from '../utils/getLastWatered';
import { toCatalogPlant } from '../utils/toCatalogPlant';

import PlantField from '../components/plant-form/PlantField';
import Choice from '../components/plant-form/Choice';
import PlantReminderToggle from '../components/notificanions/PlantReminderToggle';
import LoadingIndicator from '../components/loading-indicator/LoadingIndicator';
import ErrorMessage from '../components/error-message/ErrorMessage';
import NotFound from '../components/not-found/NotFound';

import { colors } from '../theme';

const lightOptions = [
    { label: 'Low light', value: 'Low light', icon: 'cloud-outline' },
    { label: 'Indirect light', value: 'Bright indirect light', icon: 'partly-sunny-outline' },
    { label: 'Direct sun', value: 'Direct sunlight', icon: 'sunny-outline' },
];

const wateredOptions = [
    { label: 'Today', value: 0 },
    { label: 'Yesterday', value: 1 },
    { label: 'Not sure', value: null },
];

const initialValues = {
    name: '',
    species: '',
    location: '',
    wateringFrequencyDays: 7,
    lastWateredDaysAgo: null,
    lightPreference: 'Bright indirect light',
    remindersEnabled: false,
    notes: '',
}

export default function EditPlantScreen({
    route,
    navigation,
}) {
    const { plantId } = route.params;
    const [plantData, setPlantData] = useState(null);
    const [photo, setPhoto] = useState(null);
    const [photoRemoved, setPhotoRemoved] = useState(false);
    const [photoError, setPhotoError] = useState('');
    const [pickingPhoto, setPickingPhoto] = useState(false);
    const pickingPhotoRef = useRef(false);

    const previewUri = photo?.uri ?? (photoRemoved ? null : plantData?.imagePath);

    const [nameError, setNameError] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [loadingError, setLoadingError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [reminderBusy, setReminderBusy] = useState(false);
    const initialLastWateredDaysAgo = useRef(null);

    const submittingRef = useRef(false);
    const nameInput = useRef(null);
    const speciesInput = useRef(null);
    const locationInput = useRef(null);
    const notesInput = useRef(null);
    const mounted = useRef(false);

    const { scrollRef, focusInput, blurInput, onScroll, ensureInputVisible } = useKeyboardAwareScroll();

    const savedDaysAgo = initialLastWateredDaysAgo.current;

    const changeWateringFrequency = (change) => {
        setValues((previous) => ({
            ...previous,
            wateringFrequencyDays: Math.min(30, Math.max(1, previous.wateringFrequencyDays + change)),
        }));
    };

    const editWateredOptions = [
        ...(Number.isInteger(savedDaysAgo) && savedDaysAgo > 1
            ? [{
                label: `${savedDaysAgo} days ago`,
                value: savedDaysAgo,
            }]
            : []),
        ...wateredOptions,
    ];

    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false
        }
    }, []);

    const selectPhoto = async (source) => {
        if (submittingRef.current || pickingPhotoRef.current) {
            return;
        }

        pickingPhotoRef.current = true;
        setPickingPhoto(true);
        setPhotoError('');

        try {
            if (source === 'camera') {
                const permission = await ImagePicker.requestCameraPermissionsAsync();

                if (!permission.granted) {
                    if (mounted.current) {
                        setPhotoError('Allow camera access in your phone settings to take a photo.');
                    }
                    return;
                }
            }

            const options = {
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
            }

            const result = source === 'camera'
                ? await ImagePicker.launchCameraAsync(options)
                : await ImagePicker.launchImageLibraryAsync(options);

            if (!result.canceled && mounted.current) {
                setPhoto(result.assets[0]);
                setPhotoRemoved(false);
                setSubmitError('');
            }
        } catch {
            if (mounted.current) {
                setPhotoError('Could not open the photo picker. Please try again.');
            }
        } finally {
            pickingPhotoRef.current = false;
            if (mounted.current) {
                setPickingPhoto(false);
            }
        }
    }

    const removePhoto = () => {
        setPhoto(null);
        setPhotoRemoved(true);
        setPhotoError('');
        setSubmitError('');
    }

    const editPlantHandler = async (values) => {

        if (loading || !plantData || submittingRef.current || reminderBusy || pickingPhotoRef.current) {
            return;
        }

        setNameError('');
        setSubmitError('');

        const name = values.name.trim();

        if (!name) {
            setNameError('Please give your plant a name');
            nameInput.current?.focus();
            return;
        }

        Keyboard.dismiss();

        submittingRef.current = true;
        setSubmitting(true);

        let uploadedPhoto = null;
        let editedPlant = null;

        try {
            const changes = {
                name,
                species: values.species.trim(),
                location: values.location.trim(),
                wateringFrequencyDays: values.wateringFrequencyDays,
                lastWateredAt: values.lastWateredDaysAgo === initialLastWateredDaysAgo.current
                    ? plantData.lastWateredAt
                    : getLastWatered(values.lastWateredDaysAgo),
                lightPreference: values.lightPreference,
                remindersEnabled: values.remindersEnabled,
                notes: values.notes.trim(),
                imagePath: photoRemoved ? null : (plantData.imagePath ?? null),
            };

            if (photo) {
                uploadedPhoto = await uploadPlantPhoto(photo);
                changes.imagePath = uploadedPhoto.imageUrl;
            }

            const editedPlant = await editPlant(plantId, changes);

            if (mounted.current) {
                setPlantData(editedPlant);
                setPhoto(null);
                setPhotoRemoved(false);
            }

            if (plantData.imagePath && plantData.imagePath !== editedPlant.imagePath) {
                try {
                    await deletePlantPhotoByUrl(plantData.imagePath);
                } catch (cleanupError) {
                    console.warn('Could not remove the previous plant photo:', cleanupError);
                }
            }

            try {
                const warning = await schedulePlantReminder(editedPlant);

                if (warning && mounted.current) {
                    Alert.alert('Plant saved', warning);
                }
            } catch {
                if (mounted.current) {
                    Alert.alert('Plant saved', 'Your changes were saved, but the reminder could not be scheduled.');
                }
            }

            if (mounted.current) {
                navigation.goBack();
            }
        } catch (err) {
            if (uploadedPhoto && !editedPlant) {
                try {
                    const savedPlant = await getPlantById(plantId);

                    if (!savedPlant || savedPlant.imagePath !== uploadedPhoto.imageUrl) {
                        await deletePlantPhoto(uploadedPhoto.path);
                    }
                } catch (cleanupError) {
                    console.warn('Could not check or remove the unused photo:', cleanupError);
                }
            }

            if (mounted.current) {
                setSubmitError(typeof err?.message === 'string' && err.message
                    ? err.message
                    : 'Could not save the changes. Please try again.'
                );
            }
        } finally {
            submittingRef.current = false;

            if (mounted.current) {
                setSubmitting(false);
            }
        }
    };

    const { values, setValues, register, changeHandler, formAction } = useForm(
        editPlantHandler,
        initialValues
    );

    useFocusEffect(useCallback(() => {
        let active = true;

        const loadPlant = async () => {
            setLoading(true);
            setLoadingError('');

            try {
                const data = await getPlantById(plantId);

                if (active) {
                    setPlantData(data);
                    setPhoto(null);
                    setPhotoRemoved(false);
                    setPhotoError('');
                    setNameError('');
                    setSubmitError('');

                    if (data) {
                        const mappedPlant = toCatalogPlant(data, getLastWatered(0));

                        initialLastWateredDaysAgo.current = mappedPlant.daysAgo;

                        setValues({
                            name: data.name ?? '',
                            species: data.species ?? '',
                            location: data.location ?? '',
                            wateringFrequencyDays: data.wateringFrequencyDays ?? 7,
                            lastWateredDaysAgo: mappedPlant.daysAgo,
                            lightPreference: data.lightPreference ?? 'Bright indirect light',
                            remindersEnabled: data.remindersEnabled ?? false,
                            notes: data.notes ?? '',
                        })
                    }
                }
            } catch (err) {
                if (active) {
                    setPlantData(null);
                    setLoadingError(typeof err?.message === 'string' && err.message
                        ? err.message
                        : 'Could not load the plant. Please try again',
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadPlant();

        return () => {
            active = false;
        }
    }, [plantId, reloadKey, setValues]));

    if (loading) {
        return <LoadingIndicator message="Gathering plant profile..." fullScreen />;
    }

    if (loadingError) {
        return (
            <ErrorMessage
                message={loadingError}
                onRetry={() => setReloadKey((previous) => previous + 1)}
                fullScreen
            />
        );
    }

    if (!plantData) {
        return <NotFound />
    }

    return (
        <SafeAreaView style={styles.screen}>
            <View style={styles.toolbar}>
                <Pressable
                    style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
                    onPress={() => navigation.goBack()}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                >
                    <Ionicons name="arrow-back" size={24} color={colors.mainText} />
                </Pressable>
                <Text style={styles.toolbarTitle} accessibilityRole="header">Edit plant</Text>
                <View style={styles.toolbarDecoration} accessible={false}>
                    <Ionicons name="leaf-outline" size={23} color={colors.primaryGreen} />
                </View>
            </View>

            <KeyboardAvoidingView
                style={styles.keyboardContainer}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                enabled={Platform.OS === 'android'}
            >
                <ScrollView
                    ref={scrollRef}
                    style={styles.scroll}
                    contentContainerStyle={styles.content}
                    contentInsetAdjustmentBehavior="never"
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                    automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    onLayout={ensureInputVisible}
                >
                    <View style={styles.introduction}>
                        <Text style={styles.title} accessibilityRole="header">Keep your plant up to date</Text>
                        <Text style={styles.subtitle}>Update its details and care routine.</Text>
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionTitle} accessibilityRole="header">Plant Photo</Text>
                        <View style={[styles.photoArea, previewUri && styles.photoAreaFilled]}>
                            {previewUri ? (
                                <Image
                                    source={{ uri: previewUri }}
                                    style={styles.photo}
                                    accessibilityLabel={`Photo of ${values.name.trim() || 'your plant'}`}
                                />
                            ) : (
                                <>
                                    <View style={styles.photoIcon} accessible={false}>
                                        <Ionicons name="leaf-outline" size={38} color={colors.primaryGreen} />
                                        <View style={styles.cameraBadge}>
                                            <Ionicons name="camera" size={15} color="#FFFFFF" />
                                        </View>
                                    </View>
                                    <Text style={styles.photoTitle}>Give your plant a fresh look</Text>
                                    <Text style={styles.photoHint}>Take a photo or choose one you love.</Text>
                                </>
                            )}
                        </View>
                        <View style={styles.photoActions}>
                            <Pressable
                                style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}
                                onPress={() => selectPhoto('camera')}
                                disabled={submitting || pickingPhoto}
                                accessibilityRole="button"
                                accessibilityLabel="Take a plant photo"
                            >
                                <Ionicons name="camera-outline" size={20} color={colors.primaryGreen} />
                                <Text style={styles.photoButtonText}>Take photo</Text>
                            </Pressable>
                            <Pressable
                                style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}
                                onPress={() => selectPhoto('gallery')}
                                disabled={submitting || pickingPhoto}
                                accessibilityRole="button"
                                accessibilityLabel="Choose a plant photo from your gallery"
                            >
                                <Ionicons name="images-outline" size={20} color={colors.primaryGreen} />
                                <Text style={styles.photoButtonText}>Gallery</Text>
                            </Pressable>
                        </View>
                        {previewUri ? (
                            <Pressable
                                style={({ pressed }) => [styles.removePhotoButton, pressed && styles.pressed]}
                                onPress={removePhoto}
                                disabled={submitting || pickingPhoto}
                                accessibilityRole="button"
                                accessibilityLabel="Remove plant photo"
                            >
                                <Text style={styles.photoButtonText}>Remove photo</Text>
                            </Pressable>
                        ) : null}
                        {photoError ? (
                            <Text style={styles.errorText} accessibilityRole='alert'>{photoError}</Text>
                        ) : null}
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionTitle} accessibilityRole="header">Meet your plant</Text>
                        <View style={styles.formCard}>
                            <PlantField
                                label='Plant name'
                                required
                                icon="leaf-outline"
                                placeholder="e.g. Monstera"
                                {...register('name')}
                                inputRef={nameInput}
                                onFocus={() => focusInput(nameInput.current)}
                                onBlur={() => blurInput(nameInput.current)}
                                error={nameError}
                                maxLength={80}
                            />
                            <PlantField
                                label='Species (optional)'
                                icon="flower-outline"
                                placeholder="e.g. Monstera deliciosa"
                                {...register('species')}
                                inputRef={speciesInput}
                                onFocus={() => focusInput(speciesInput.current)}
                                onBlur={() => blurInput(speciesInput.current)}
                                autoCorrect={false}
                                maxLength={120}
                            />
                            <PlantField
                                label='Location (optional)'
                                icon="location-outline"
                                placeholder="e.g. Living room"
                                {...register('location')}
                                inputRef={locationInput}
                                onFocus={() => focusInput(locationInput.current)}
                                onBlur={() => blurInput(locationInput.current)}
                                maxLength={100}
                            />
                        </View>
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionTitle} accessibilityRole="header">Your care plan</Text>
                        <View style={styles.careCard}>
                            <View style={styles.careHeading}>
                                <View style={styles.waterIcon} accessible={false}>
                                    <Ionicons name="water-outline" size={23} color="#168C96" />
                                </View>
                                <View style={styles.careHeadingText}>
                                    <Text style={styles.careTitle}>Watering schedule</Text>
                                    <Text style={styles.hint}>Choose a routine that suits your plant.</Text>
                                </View>
                            </View>

                            <View style={styles.frequencyRow}>
                                <Text style={styles.fieldLabel}>Water every</Text>
                                <View style={styles.stepper}>
                                    <Pressable
                                        style={({ pressed }) => [
                                            styles.stepButton,
                                            values.wateringFrequencyDays === 1 && styles.disabled,
                                            pressed && styles.pressed,
                                        ]}
                                        onPress={() => changeWateringFrequency(-1)}
                                        disabled={values.wateringFrequencyDays === 1}
                                        accessibilityRole="button"
                                        accessibilityLabel="Decrease days between watering"
                                        accessibilityState={{ disabled: values.wateringFrequencyDays === 1 }}
                                    >
                                        <Ionicons name="remove" size={21} color={colors.primaryGreen} />
                                    </Pressable>
                                    <Text
                                        style={styles.frequencyValue}
                                        accessibilityLabel={`Every ${values.wateringFrequencyDays} ${values.wateringFrequencyDays === 1 ? 'day' : 'days'}`}
                                        accessibilityLiveRegion="polite"
                                    >
                                        {values.wateringFrequencyDays} {values.wateringFrequencyDays === 1 ? 'day' : 'days'}
                                    </Text>
                                    <Pressable
                                        style={({ pressed }) => [
                                            styles.stepButton,
                                            values.wateringFrequencyDays === 30 && styles.disabled,
                                            pressed && styles.pressed,
                                        ]}
                                        onPress={() => changeWateringFrequency(1)}
                                        disabled={values.wateringFrequencyDays === 30}
                                        accessibilityRole="button"
                                        accessibilityLabel="Increase days between watering"
                                        accessibilityState={{ disabled: values.wateringFrequencyDays === 30 }}
                                    >
                                        <Ionicons name="add" size={21} color={colors.primaryGreen} />
                                    </Pressable>
                                </View>
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.field}>
                                <Text style={styles.fieldLabel}>Last watered</Text>
                                <View style={styles.choices}>
                                    {editWateredOptions.map((option) => (
                                        <Choice
                                            key={option.label}
                                            label={option.label}
                                            selected={values.lastWateredDaysAgo === option.value}
                                            onPress={() => changeHandler('lastWateredDaysAgo', option.value)}
                                        />
                                    ))}
                                </View>
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.field}>
                                <View style={styles.labelRow}>
                                    <Ionicons name="sunny-outline" size={19} color="#B78014" />
                                    <Text style={styles.fieldLabel}>Light preference</Text>
                                </View>
                                <View style={styles.choices}>
                                    {lightOptions.map((option) => (
                                        <Choice
                                            key={option.value}
                                            label={option.label}
                                            icon={option.icon}
                                            selected={values.lightPreference === option.value}
                                            onPress={() => changeHandler('lightPreference', option.value)}
                                        />
                                    ))}
                                </View>
                            </View>
                        </View>
                    </View>

                    <PlantReminderToggle
                        value={values.remindersEnabled}
                        onChange={(enabled) => changeHandler('remindersEnabled', enabled)}
                        hasWateringDate={values.lastWateredDaysAgo !== null}
                        disabled={submitting}
                        onBusyChange={setReminderBusy}
                    />

                    <View style={styles.section}>
                        <PlantField
                            label="My notes (optional)"
                            icon="document-text-outline"
                            placeholder="A gift from a friend? A favourite sunny spot? Write it here."
                            value={values.notes}
                            inputRef={notesInput}
                            onFocus={() => focusInput(notesInput.current)}
                            onBlur={() => blurInput(notesInput.current)}
                            onContentSizeChange={ensureInputVisible}
                            onChangeText={(value) => changeHandler('notes', value)}
                            multiline
                            maxLength={1000}
                        />
                    </View>

                    <Pressable
                        style={({ pressed }) => [styles.submitButton, (submitting || reminderBusy) && styles.disabled, pressed && !submitting && !reminderBusy && styles.pressed]}
                        onPress={formAction}
                        disabled={submitting || reminderBusy || pickingPhoto}
                        accessibilityRole="button"
                        accessibilityLabel={submitting
                            ? 'Saving plant changes'
                            : reminderBusy
                                ? 'Updating reminder preference'
                                : "Save plant changes"
                        }
                        accessibilityState={{ disabled: submitting || reminderBusy || pickingPhoto, busy: submitting || reminderBusy || pickingPhoto }}
                    >
                        {submitting ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Ionicons name="checkmark-circle-outline" size={23} color="#FFFFFF" />
                        )}
                        <Text style={styles.submitText} accessibilityLiveRegion='polite'>
                            {submitting
                                ? 'Saving plant changes...'
                                : reminderBusy
                                    ? 'Updating reminders...'
                                    : 'Save plant changes'
                            }
                        </Text>
                    </Pressable>
                    {submitError ? (
                        <Text style={styles.errorText} accessibilityRole='alert'>
                            {submitError}
                        </Text>
                    ) : null}

                    <Pressable
                        style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
                        onPress={() => navigation.goBack()}
                        disabled={submitting || pickingPhoto}
                        accessibilityRole="button"
                        accessibilityLabel="Cancel editing plant"
                    >
                        <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>

                    <View style={styles.footer} accessible={false}>
                        <Ionicons name="leaf-outline" size={15} color={colors.secondaryText} />
                        <Text style={styles.footerText}>A little care. A lot of green.</Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.screenBackground,
    },
    toolbar: {
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingTop: 6,
        paddingBottom: 10,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 15,
        backgroundColor: colors.cardBackground,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    toolbarTitle: {
        flex: 1,
        fontSize: 16,
        lineHeight: 22,
        fontWeight: '600',
        color: colors.mainText,
        textAlign: 'center',
    },
    toolbarDecoration: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    keyboardContainer: {
        flex: 1
    },
    scroll: {
        flex: 1
    },
    content: {
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 26,
        gap: 24,
    },
    introduction: {
        gap: 7
    },
    title: {
        fontSize: 29,
        lineHeight: 37,
        fontWeight: '800',
        letterSpacing: -0.8,
        color: colors.mainText,
    },
    subtitle: {
        fontSize: 14,
        lineHeight: 21,
        color: colors.secondaryText,
    },
    section: {
        gap: 12
    },
    sectionTitle: {
        fontSize: 20,
        lineHeight: 27,
        fontWeight: '700',
        letterSpacing: -0.4,
        color: colors.mainText,
    },
    photoArea: {
        width: '100%',
        minHeight: 190,
        padding: 22,
        borderRadius: 24,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#B7C6A7',
        backgroundColor: '#EDF1E6',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        overflow: 'hidden',
    },
    photoAreaFilled: {
        padding: 0,
        borderStyle: 'solid',
        aspectRatio: 1.7,
    },
    photo: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover'
    },
    photoIcon: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: '#DEE8D3',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 5,
    },
    cameraBadge: {
        position: 'absolute',
        right: -2,
        bottom: 0,
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 3,
        borderColor: '#EDF1E6',
        backgroundColor: colors.primaryGreen,
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoTitle: {
        fontSize: 15,
        lineHeight: 21,
        fontWeight: '600',
        color: colors.mainText,
        textAlign: 'center',
    },
    photoHint: {
        fontSize: 12,
        lineHeight: 18,
        color: colors.secondaryText,
        textAlign: 'center',
    },
    photoActions: {
        flexDirection: 'row',
        gap: 10
    },
    photoButton: {
        flex: 1,
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 11,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardBackground,
    },
    removePhotoButton: {
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorText: {
        color: '#A63D32',
        fontSize: 13,
        lineHeight: 19,
    },
    photoButtonText: {
        flexShrink: 1,
        fontSize: 13,
        lineHeight: 19,
        fontWeight: '600',
        color: colors.primaryGreen,
        textAlign: 'center',
    },
    formCard: {
        padding: 16,
        gap: 18,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardBackground,
    },
    field: {
        gap: 9
    },
    fieldLabel: {
        fontSize: 13,
        lineHeight: 19,
        fontWeight: '600',
        color: colors.mainText,
    },
    careCard: {
        padding: 16,
        gap: 18,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardBackground,
    },
    careHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11
    },
    waterIcon: {
        width: 43,
        height: 43,
        borderRadius: 15,
        backgroundColor: '#D8EEEB',
        alignItems: 'center',
        justifyContent: 'center',
    },
    careHeadingText: {
        flex: 1,
        gap: 3
    },
    careTitle: {
        fontSize: 16,
        lineHeight: 22,
        fontWeight: '700',
        color: colors.mainText,
    },
    hint: {
        fontSize: 12,
        lineHeight: 18,
        color: colors.secondaryText
    },
    frequencyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
    },
    stepper: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        maxWidth: '100%',
        borderRadius: 15,
        borderWidth: 1,
        borderColor: '#D6E1CC',
        backgroundColor: '#EDF2E7',
    },
    stepButton: {
        width: 44,
        height: 46,
        alignItems: 'center',
        justifyContent: 'center'
    },
    frequencyValue: {
        minWidth: 65,
        paddingHorizontal: 4,
        fontSize: 15,
        lineHeight: 22,
        fontWeight: '700',
        color: colors.primaryGreen,
        textAlign: 'center',
    },
    divider: {
        height: 1,
        backgroundColor: colors.border
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7
    },
    choices: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8
    },
    submitButton: {
        minHeight: 55,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
        gap: 9,
        borderRadius: 17,
        backgroundColor: colors.primaryGreen,
    },
    submitText: {
        flexShrink: 1,
        fontSize: 16,
        lineHeight: 22,
        fontWeight: '700',
        color: '#FFFFFF'
    },
    cancelButton: {
        minHeight: 48,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardBackground,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -12,
    },
    cancelText: {
        fontSize: 14,
        lineHeight: 21,
        fontWeight: '600',
        color: colors.secondaryText
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6
    },
    footerText: {
        flexShrink: 1,
        fontSize: 12,
        lineHeight: 18,
        color: colors.secondaryText,
        textAlign: 'center'
    },
    pressed: {
        opacity: 0.75
    },
    disabled: {
        opacity: 0.35
    },
});