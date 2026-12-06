import { useCallback, useMemo, useRef, useState } from "react";
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@react-native-vector-icons/ionicons";
import { useFocusEffect } from "@react-navigation/native";

import { getPlants } from "../services/plantService";
import useCurrentDate from "../hooks/useCurrentDate";
import { toCatalogPlant } from "../utils/toCatalogPlant";

import HomeHeader from "../components/home/HomeHeader";
import SectionHeader from "../components/home/SectionHeader";
import PlantCard from "../components/home/PlantCard";
import CareRow from "../components/home/CareRow";
import LoadingIndicator from "../components/loading-indicator/LoadingIndicator";
import ErrorMessage from "../components/error-message/ErrorMessage";
import EmptyState from "../components/empty-state/EmptyState";

import { colors } from "../theme";
import PlantCareBasics from "../components/home/PlantCareBasics";

export default function HomeScreen({
    navigation,
}) {
    const insets = useSafeAreaInsets();
    const { width, fontScale } = useWindowDimensions();
    const contentWidth = Math.min(width - insets.left - insets.right, 560) - 36;
    const plantCardWidth = Math.max(108 * fontScale, (contentWidth - 18) / 3);

    const { today, refreshToday } = useCurrentDate();
    const [plantData, setPlantData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingError, setLoadingError] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [refreshError, setRefreshError] = useState('');
    const focused = useRef(false);
    const requestId = useRef(0);
    const requestPending = useRef(false);

    const loadPlants = useCallback(async (isRefresh = false) => {
        if (!focused.current || requestPending.current) {
            return;
        }

        requestPending.current = true;
        const currentRequest = ++requestId.current;
        const isCurrent = () => focused.current && requestId.current === currentRequest;

        setRefreshError('');
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
            setLoadingError('');
            setRefreshing(false);
        }

        try {
            const data = await getPlants();

            if (isCurrent()) {
                setPlantData(data);
                refreshToday();
            }
        } catch (err) {
            if (isCurrent()) {
                const message = err?.message || 'Could not load your plants. Please try again.';
                if (isRefresh) {
                    setRefreshError(message);
                } else {
                    setLoadingError(message);
                }
            }
        } finally {
            if (isCurrent()) {
                requestPending.current = false;
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [refreshToday]);

    useFocusEffect(useCallback(() => {
        focused.current = true;
        loadPlants();

        return () => {
            focused.current = false;
            requestId.current += 1;
            requestPending.current = false;
        };
    }, [loadPlants]));

    const plants = useMemo(() => [...plantData]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((plant) => {
            return toCatalogPlant(plant, today);
        }), [plantData, today]);

    const scrollViewPlants = plants.slice(0, 6);

    const todaysCare = plants.filter((plant) => plant.status === 'water');
    const todaysCareLength = todaysCare.length;

    if (loading) {
        return <LoadingIndicator message="Gathering your garden..." fullScreen />
    }

    if (loadingError) {
        return (
            <ErrorMessage
                message={loadingError}
                onRetry={() => loadPlants()}
                fullScreen
            />
        )
    }

    return (
        <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                alwaysBounceVertical
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => loadPlants(true)}
                        enabled={!loading}
                        colors={[colors.primaryGreen]}
                        tintColor={colors.primaryGreen}
                    />
                }
            >

                <HomeHeader />

                {refreshError ? (
                    <Text style={styles.refreshError} accessibilityRole="alert">{refreshError}</Text>
                ) : null}

                {plants.length === 0 ? (
                    <EmptyState
                        icon="leaf-outline"
                        title="Your green world starts here"
                        message="Add your first plant to start tracking its watering and care."
                        actionLabel="Add your first plant"
                        onAction={() => navigation.navigate('AddPlant')}
                    />
                ) : (
                    <>
                        <View style={styles.searchBar}>
                            <Ionicons name="search-outline" size={22} color={colors.secondaryText} />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Search plants, care tips, or problems..."
                                placeholderTextColor={colors.secondaryText}
                                accessibilityLabel="Search plants, care tips"
                                returnKeyType="search"
                                autoCorrect={false}
                            />
                        </View>

                        <View style={styles.section}>
                            <SectionHeader
                                title="My Plants"
                                actionLabel="View all"
                                onPress={() => navigation.navigate('Plants')}
                            />
                            <ScrollView
                                horizontal
                                style={styles.plantScroller}
                                contentContainerStyle={styles.plantRow}
                                showsHorizontalScrollIndicator={false}
                            >
                                {scrollViewPlants.map((plant) => (
                                    <PlantCard
                                        key={plant.id}
                                        plant={plant}
                                        width={plantCardWidth}
                                        onPress={() => navigation.navigate('PlantDetails', {
                                            plantId: plant.id
                                        })}
                                    />
                                ))}
                            </ScrollView>
                        </View>

                        <View style={styles.carePanel}>
                            <SectionHeader
                                title="Today's Care"
                                actionLabel="See all"
                                onPress={() => navigation.navigate('Reminders')}
                            />

                            <View style={styles.careBody}>
                                <View style={styles.careList}>
                                    <CareRow
                                        icon="water"
                                        iconColor="#168C96"
                                        iconBackground="#D8EEEB"
                                        title={todaysCareLength === 0 ? (
                                            'No watering due'
                                        ) : (
                                            `Water ${todaysCareLength} ${todaysCareLength === 1 ? 'plant' : 'plants'}`
                                        )}
                                        subtitle={todaysCareLength === 0
                                            ? "You're all caught up"
                                            : todaysCareLength <= 2
                                                ? todaysCare.map((plant) => plant.name).join(' & ')
                                                : `${todaysCare[0].name}, ${todaysCare[1].name} +${todaysCareLength - 2} more`}
                                        onPress={() => navigation.navigate('Reminders')}
                                    />

                                </View>
                                <View style={styles.careDecoration} accessible={false}>
                                    <View style={styles.careDecorationCircle}>
                                        <Ionicons name="water-outline" size={38} color="#7A9A63" />
                                    </View>
                                    <Text style={styles.careQuote}>Small steps,{'\n'}healthy plants</Text>
                                </View>
                            </View>
                        </View>

                        <PlantCareBasics />
                    </>
                )}
            </ScrollView>

        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.screenBackground,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
        paddingHorizontal: 18,
        paddingTop: 18,
        paddingBottom: 28,
        gap: 24,
    },
    refreshError: {
        color: '#A63D32',
        fontSize: 13,
        lineHeight: 19,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 52,
        paddingHorizontal: 15,
        borderRadius: 27,
        backgroundColor: colors.cardBackground,
        borderWidth: 1,
        borderColor: colors.border,
    },
    searchInput: {
        flex: 1,
        minWidth: 0,
        paddingVertical: 14,
        paddingHorizontal: 0,
        fontSize: 13,
        color: colors.mainText,
    },
    section: {
        gap: 12,
    },
    plantRow: {
        flexDirection: 'row',
        alignItems: 'stretch',
        gap: 9,
    },
    plantScroller: {
        flexGrow: 0,
    },
    carePanel: {
        padding: 14,
        borderRadius: 22,
        backgroundColor: '#EAF0E2',
        gap: 12,
    },
    careBody: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    careList: {
        flex: 1,
        backgroundColor: '#F8FAF4',
        borderRadius: 17,
        overflow: 'hidden',
    },
    careDivider: {
        height: 1,
        backgroundColor: colors.border,
        marginLeft: 53,
        marginRight: 10,
    },
    careDecoration: {
        width: 68,
        alignItems: 'center',
        gap: 7,
    },
    careDecorationCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: '#DFE9D3',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: '-12deg' }],
    },
    careQuote: {
        fontSize: 11,
        lineHeight: 16,
        fontStyle: 'italic',
        textAlign: 'center',
        color: '#6B805E',
    },
    quickLinks: {
        flexDirection: 'row',
        alignItems: 'stretch',
        gap: 10,
    },
    quickCard: {
        flex: 1,
        minWidth: 0,
        padding: 12,
        borderRadius: 20,
        gap: 9,
    },
    scheduleCard: {
        backgroundColor: '#EAF0E2',
    },
    tipsCard: {
        backgroundColor: '#FFF5DE',
    },
    quickCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    quickIcon: {
        width: 30,
        height: 34,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scheduleIcon: {
        backgroundColor: '#D5E8C8',
    },
    tipsIcon: {
        backgroundColor: '#FFE9AE',
    },
    quickTitle: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '700',
        color: colors.mainText,
    },
    quickSubtitle: {
        fontSize: 11,
        lineHeight: 16,
        color: colors.secondaryText,
    },
    scheduleBottom: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 5,
        paddingTop: 8,
    },
    scheduleCount: {
        fontSize: 35,
        lineHeight: 42,
        fontWeight: '800',
        color: colors.mainText,
        letterSpacing: -1,
    },
    scheduleCountLabel: {
        flex: 1,
        fontSize: 11,
        lineHeight: 16,
        color: colors.secondaryText,
        paddingBottom: 3,
    },
    scheduleImage: {
        width: 43,
        height: 64,
        borderRadius: 17,
        resizeMode: 'cover',
    },
    tipPreview: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        padding: 7,
        marginTop: 4,
        borderRadius: 14,
        backgroundColor: '#FFFBF1',
    },
    tipImage: {
        width: 37,
        height: 54,
        borderRadius: 10,
        resizeMode: 'cover',
    },
    tipText: {
        flex: 1,
        fontSize: 11,
        lineHeight: 16,
        color: colors.mainText,
    },
    pressed: {
        opacity: 0.65,
    },
});