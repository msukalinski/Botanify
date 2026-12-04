import { useCallback, useState } from 'react';
import Ionicons from '@react-native-vector-icons/ionicons';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import useUser from '../hooks/useUser';
import useCurrentDate from '../hooks/useCurrentDate';

import { getPlants } from '../services/plantService';
import { logout } from '../services/userService';

import { toCatalogPlant } from '../utils/toCatalogPlant';
import StatCard from '../components/profile/StatCard';
import InfoRow from '../components/profile/InfoRow';
import MenuRow from '../components/profile/MenuRow';
import LoadingIndicator from '../components/loading-indicator/LoadingIndicator';
import ErrorMessage from '../components/error-message/ErrorMessage';

import { colors } from '../theme';

export default function ProfileScreen({
    navigation,
}) {
    const { user } = useUser();
    const userId = user?.id;
    const { today } = useCurrentDate();

    const [plantData, setPlantData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingError, setLoadingError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [loggingOut, setLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState('');

    const email = user?.email ?? '';
    const username = user?.user_metadata?.username?.trim() ?? '';
    const displayName = username || 'Plant lover';
    const initials = displayName.slice(0, 2).toUpperCase();
    const joinedDate = user?.created_at ? new Date(user.created_at) : null;
    const memberSince = joinedDate && Number.isFinite(joinedDate.getTime())
        ? joinedDate.toLocaleDateString('en-GB', {
            month: 'long',
            year: 'numeric'
        })
        : 'Not available';

    useFocusEffect(useCallback(() => {
        if (!userId) {
            return;
        }

        let active = true;

        const loadPlants = async () => {
            setLoading(true);
            setLoadingError('');

            try {
                const data = await getPlants();

                if (active) {
                    setPlantData(data);
                }
            } catch (err) {
                if (active) {
                    setPlantData([]);
                    setLoadingError(err?.message || 'Could not load your statistics. Please try again.');
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadPlants();

        return () => {
            active = false;
        }
    }, [userId, reloadKey]));

    const plants = plantData.map((plant) => toCatalogPlant(plant, today));
    const plantCount = plants.length;
    const reminderCount = plants.filter((plant) => plant.remindersEnabled).length;
    const dueTodayCount = plants.filter((plant) => plant.daysUntilWatering === 0).length;

    const logoutHandler = async () => {
        if (loggingOut) {
            return;
        }

        setLogoutError('');
        setLoggingOut(true);

        try {
            await logout();
        } catch (err) {
            setLogoutError(err?.message || 'Could not log out. Please try again.');
        } finally {
            setLoggingOut(false);
        }
    };

    if (!user) {
        return null;
    }

    return (
        <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                contentInsetAdjustmentBehavior="never"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        <Text style={styles.appLabel}>Botanify</Text>
                        <Text style={styles.title} accessibilityRole="header">My Profile</Text>
                        <Text style={styles.subtitle}>Your own little corner of green.</Text>
                    </View>
                    <View style={styles.headerIcon}>
                        <Ionicons name="person-outline" size={26} color={colors.primaryGreen} />
                    </View>
                </View>

                <View style={styles.profileCard}>
                    <View style={styles.avatarContainer}>
                        <View style={styles.avatar} accessible={false}>
                            <Text style={styles.avatarInitials} maxFontSizeMultiplier={1.3}>
                                {initials}
                            </Text>
                        </View>
                        <View style={styles.avatarBadge} accessible={false}>
                            <Ionicons name="leaf" size={18} color={colors.primaryGreen} />
                        </View>
                    </View>

                    <View style={styles.identity}>
                        <Text style={styles.displayName} accessibilityRole="header">{displayName}</Text>
                        {username ? <Text style={styles.username}>{'@' + username}</Text> : null}
                        <View style={styles.memberBadge}>
                            <Ionicons name="leaf-outline" size={13} color={colors.primaryGreen} />
                            <Text style={styles.memberBadgeText}>Plant parent</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle} accessibilityRole="header">Your green world</Text>
                    {loading ? (
                        <LoadingIndicator message='Loading your statistics...' />
                    ) : loadingError ? (
                        <ErrorMessage
                            title='Could not load statistics'
                            message={loadingError}
                            onRetry={() => setReloadKey((previous) => previous + 1)}
                        />
                    ) : (
                        <View style={styles.statsRow}>
                            <StatCard
                                icon="leaf-outline"
                                value={plantCount}
                                label="Plants"
                                iconColor={colors.primaryGreen}
                                iconBackground="#E5EEDB"
                            />
                            <StatCard
                                icon="notifications-outline"
                                value={reminderCount}
                                label="Reminders"
                                iconColor="#B78018"
                                iconBackground="#FFF0CF"
                            />
                            <StatCard
                                icon="water-outline"
                                value={dueTodayCount}
                                label="Due today"
                                iconColor="#168C96"
                                iconBackground="#D8EEEB"
                            />
                        </View>
                    )}
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle} accessibilityRole="header">Account details</Text>
                    <View style={styles.infoCard}>
                        <InfoRow
                            icon="person-outline"
                            label="Username"
                            value={username ? '@' + username : 'Not added'}
                        />
                        <InfoRow
                            icon="mail-outline"
                            label="Email address"
                            value={email || 'Not added'}
                        />
                        <InfoRow
                            icon="calendar-outline"
                            label="Member since"
                            value={memberSince}
                            last
                        />
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle} accessibilityRole="header">My garden</Text>
                    <View style={styles.menuCard}>
                        <MenuRow
                            icon="leaf-outline"
                            title="My plants"
                            subtitle={loading
                                ? 'Loading your collection'
                                : loadingError
                                    ? 'Open your plant collection'
                                    : `${plantCount} ${plantCount === 1 ? 'plant' : 'plants'} in your collection`}
                            onPress={() => navigation.navigate('Plants')}
                        />
                        <MenuRow
                            icon="notifications-outline"
                            title="Watering reminders"
                            subtitle="Keep your care routine close"
                            onPress={() => navigation.navigate('Reminders')}
                            last
                        />
                    </View>
                </View>

                <Pressable
                    style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
                    onPress={logoutHandler}
                    disabled={loggingOut}
                    accessibilityRole="button"
                    accessibilityLabel={loggingOut ? 'Logging out' : 'Log out'}
                    accessibilityState={{
                        disabled: loggingOut,
                        busy: loggingOut,
                    }}
                >
                    {loggingOut ? (
                        <ActivityIndicator size='small' color='#FFFFFF' />
                    ) : (
                        <Ionicons name="log-out-outline" size={21} color="#A63D32" />
                    )}
                    <Text style={styles.logoutText}>
                        {loggingOut ? 'Logging out' : 'Log out'}
                    </Text>
                </Pressable>

                {logoutError ? (
                    <Text style={styles.error} accessibilityRole='alert'>
                        {logoutError}
                    </Text>
                ) : null}

                <View style={styles.footer} accessible={false}>
                    <Ionicons name="leaf-outline" size={15} color={colors.secondaryText} />
                    <Text style={styles.footerText}>A little care. A lot of green.</Text>
                </View>
            </ScrollView>

        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.screenBackground
    },
    scroll: {
        flex: 1
    },
    content: {
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
        paddingHorizontal: 18,
        paddingTop: 22,
        paddingBottom: 28,
        gap: 24,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16
    },
    headerText: {
        flex: 1
    },
    appLabel: {
        fontSize: 11,
        lineHeight: 16,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 2,
        color: colors.primaryGreen,
        marginBottom: 4,
    },
    title: {
        fontSize: 31,
        lineHeight: 39,
        fontWeight: '800',
        letterSpacing: -1,
        color: colors.mainText,
    },
    subtitle: {
        fontSize: 13,
        lineHeight: 20,
        color: colors.secondaryText,
        marginTop: 5
    },
    headerIcon: {
        width: 50,
        height: 50,
        borderRadius: 18,
        backgroundColor: '#E3EBD6',
        alignItems: 'center',
        justifyContent: 'center',
    },
    profileCard: {
        paddingHorizontal: 22,
        paddingVertical: 24,
        borderRadius: 25,
        borderWidth: 1,
        borderColor: '#D7E1CC',
        backgroundColor: '#EDF2E7',
        alignItems: 'center',
        gap: 18,
    },
    avatarContainer: {
        width: 92,
        height: 92
    },
    avatar: {
        width: 86,
        height: 86,
        borderRadius: 43,
        backgroundColor: '#D5E3C8',
        borderWidth: 3,
        borderColor: '#FCFDF9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarImage: {
        width: 86,
        height: 86,
        borderRadius: 43,
        borderWidth: 3,
        borderColor: '#FCFDF9',
        resizeMode: 'cover',
    },
    avatarInitials: {
        fontSize: 28,
        lineHeight: 36,
        fontWeight: '700',
        color: colors.primaryGreen
    },
    avatarBadge: {
        position: 'absolute',
        right: 0,
        bottom: 2,
        width: 31,
        height: 31,
        borderRadius: 16,
        borderWidth: 3,
        borderColor: '#EDF2E7',
        backgroundColor: '#FCFDF9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    identity: {
        alignItems: 'center',
        gap: 6,
        width: '100%'
    },
    displayName: {
        fontSize: 24,
        lineHeight: 32,
        fontWeight: '800',
        letterSpacing: -0.5,
        color: colors.mainText,
        textAlign: 'center'
    },
    username: {
        fontSize: 13,
        lineHeight: 20,
        color: colors.secondaryText,
        textAlign: 'center'
    },
    memberBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        maxWidth: '100%',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 13,
        backgroundColor: '#DCE8CF',
        gap: 5,
        marginTop: 3,
    },
    memberBadgeText: {
        flexShrink: 1,
        fontSize: 11,
        lineHeight: 17,
        fontWeight: '600',
        color: colors.primaryGreen
    },
    editButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
        maxWidth: '100%',
        paddingHorizontal: 23,
        paddingVertical: 12,
        borderRadius: 15,
        backgroundColor: colors.primaryGreen,
        gap: 8,
    },
    editButtonText: {
        flexShrink: 1,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: '600',
        color: '#FFFFFF',
        textAlign: 'center'
    },
    section: {
        gap: 12
    },
    sectionTitle: {
        fontSize: 20,
        lineHeight: 27,
        fontWeight: '700',
        letterSpacing: -0.4,
        color: colors.mainText
    },
    statsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'stretch',
        gap: 10
    },
    infoCard: {
        paddingHorizontal: 15,
        borderRadius: 21,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardBackground,
    },
    menuCard: {
        paddingHorizontal: 15,
        borderRadius: 21,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardBackground,
    },
    logoutButton: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 13,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#F0D1CC',
        backgroundColor: '#FFF3F0',
    },
    logoutText: {
        flexShrink: 1,
        fontSize: 14,
        lineHeight: 21,
        fontWeight: '600',
        color: '#A63D32',
        textAlign: 'center'
    },
    error: {
        fontSize: 12,
        lineHeight: 18,
        color: '#A63D32',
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
        opacity: 0.7,
    },
});