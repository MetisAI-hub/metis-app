// The Metis membership: one plan, A$15 a week, sold through RevenueCat (App Store
// and Google Play). Off until a RevenueCat public key is set. In Expo Go the SDK
// runs in preview mode with no real charges.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

import { useAuth } from '@/lib/auth';
import { reportError, track } from '@/lib/observe';
import { useStore } from '@/lib/store';

/** Public SDK keys from RevenueCat (one per store). Meant to ship in the app. */
const KEY =
  Platform.OS === 'ios'
    ? (process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '')
    : Platform.OS === 'android'
      ? (process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '')
      : '';

/** The entitlement the plan unlocks in RevenueCat. */
export const ENTITLEMENT = 'pro';
/** Shown until the store gives the local price. Sean's price, 2026-12-20. */
export const LIST_PRICE = 'A$15 a week';
/** When true, Agon needs a membership. Off until the stores and TestFlight are set up. */
export const PAYWALL_ON = process.env.EXPO_PUBLIC_PAYWALL === '1';

export const paymentsOn = Boolean(KEY);

type Ctx = {
  ready: boolean;
  /** Member, or a tester, or payments not switched on yet. */
  active: boolean;
  member: boolean;
  pkg: PurchasesPackage | null;
  price: string;
  buy: () => Promise<'done' | 'cancelled' | 'failed'>;
  restore: () => Promise<boolean>;
};

const C = createContext<Ctx | null>(null);
const isMember = (i: CustomerInfo) => Boolean(i.entitlements.active[ENTITLEMENT]);

export function PurchasesProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const { state } = useStore();
  const [ready, setReady] = useState(!paymentsOn);
  const [member, setMember] = useState(false);
  const [pkg, setPkg] = useState<PurchasesPackage | null>(null);

  useEffect(() => {
    if (!paymentsOn || !userId) return;
    let gone = false;
    const onInfo = (i: CustomerInfo) => !gone && setMember(isMember(i));
    (async () => {
      try {
        if (await Purchases.isConfigured()) await Purchases.logIn(userId);
        else Purchases.configure({ apiKey: KEY, appUserID: userId });
        Purchases.addCustomerInfoUpdateListener(onInfo);
        const [info, offerings] = await Promise.all([Purchases.getCustomerInfo(), Purchases.getOfferings()]);
        if (gone) return;
        setMember(isMember(info));
        const cur = offerings.current;
        setPkg(cur?.weekly ?? cur?.availablePackages[0] ?? null);
      } catch (e) {
        reportError(e);
      } finally {
        if (!gone) setReady(true);
      }
    })();
    return () => {
      gone = true;
      Purchases.removeCustomerInfoUpdateListener(onInfo);
    };
  }, [userId]);

  const buy = useCallback(async () => {
    if (!pkg) return 'failed' as const;
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      const ok = isMember(customerInfo);
      setMember(ok);
      if (ok) track('subscribed', { price: pkg.product.priceString });
      return ok ? ('done' as const) : ('failed' as const);
    } catch (e) {
      if ((e as { userCancelled?: boolean }).userCancelled) return 'cancelled' as const;
      reportError(e);
      return 'failed' as const;
    }
  }, [pkg]);

  const restore = useCallback(async () => {
    try {
      const info = await Purchases.restorePurchases();
      setMember(isMember(info));
      return isMember(info);
    } catch (e) {
      reportError(e);
      return false;
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      member,
      active: member || !!state.tester || !paymentsOn || !PAYWALL_ON,
      pkg,
      price: pkg?.product.priceString ? `${pkg.product.priceString} a week` : LIST_PRICE,
      buy,
      restore,
    }),
    [ready, member, state.tester, pkg, buy, restore],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useMembership() {
  const c = useContext(C);
  if (!c) throw new Error('useMembership outside PurchasesProvider');
  return c;
}
