import { Redirect } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { MeshBackground } from '@/components/layout/mesh-background';
import { SideNav } from '@/components/navigation/side-nav';
import { TABS, TabBar } from '@/components/navigation/tab-bar';
import { ScheduleAsks } from '@/components/schedule/schedule-asks';
import { LoadingState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { useScreenLayout } from '@/hooks/use-screen-layout';

const TabsLayout = (): ReactElement => {
  const { status } = useAuth();
  const layout = useScreenLayout();

  if (status === 'loading') {
    return <LoadingState />;
  }

  if (status === 'guest') {
    return <Redirect href="/welcome" />;
  }

  // The router reads the tabs from this hidden list; the visible navigation is TabBar on a phone and SideNav on bigger screens.
  const routes = (
    <TabList style={styles.hidden}>
      {TABS.map((tab) => (
        <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
      ))}
    </TabList>
  );

  if (layout.wide) {
    return (
      <Tabs style={styles.fill}>
        <MeshBackground />
        <ScheduleAsks />
        <View style={styles.row}>
          <SideNav layout={layout} />
          <TabSlot style={styles.fill} />
        </View>
        {routes}
      </Tabs>
    );
  }

  return (
    <Tabs style={styles.fill}>
      <ScheduleAsks />
      <TabSlot style={styles.fill} />
      {routes}
      <TabBar />
    </Tabs>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  hidden: { display: 'none' },
});

export default TabsLayout;
