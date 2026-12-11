import { Redirect } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { TABS, TabBar } from '@/components/navigation/tab-bar';
import { LoadingState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';

const TabsLayout = (): ReactElement => {
  const { status } = useAuth();

  if (status === 'loading') {
    return <LoadingState />;
  }

  if (status === 'guest') {
    return <Redirect href="/welcome" />;
  }

  return (
    <Tabs style={styles.fill}>
      <TabSlot style={styles.fill} />
      {/* The router reads the tabs from this hidden list; the visible bar is TabBar. */}
      <TabList style={styles.hidden}>
        {TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
        ))}
      </TabList>
      <TabBar />
    </Tabs>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
});

export default TabsLayout;
