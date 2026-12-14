import { useNavigation } from '@react-navigation/native';
import React from 'react';
// import { Platform } from 'react-native'; // GRS: notifications settings hidden
import loc from '../../loc';
import { SettingsSection, SettingsListItem, SettingsScrollView } from '../../components/SettingsSection';

const NetworkSettings: React.FC = () => {
  const navigation = useNavigation();
  // const isNotificationsCapable = Platform.OS !== 'web'; // GRS
  const navigateToElectrumSettings = () => {
    navigation.navigate('ElectrumSettings');
  };

  const navigateToLightningSettings = () => {
    navigation.navigate('LightningSettings');
  };

  const navigateToBlockExplorerSettings = () => {
    navigation.navigate('SettingsBlockExplorer');
  };

  // const navigateToNotificationSettings = () => {
  //   navigation.navigate('NotificationSettings');
  // }; // GRS

  return (
    <SettingsScrollView>
      <SettingsSection>
        <SettingsListItem
          title={loc.settings.block_explorer}
          iconName="blockExplorer"
          onPress={navigateToBlockExplorerSettings}
          testID="BlockExplorerSettings"
          chevron
        />

        <SettingsListItem
          title={loc.settings.network_electrum}
          iconName="electrum"
          onPress={navigateToElectrumSettings}
          testID="ElectrumSettings"
          chevron
        />

        <SettingsListItem
          title={loc.settings.lightning_settings}
          iconName="lightning"
          onPress={navigateToLightningSettings}
          testID="LightningSettings"
          chevron
          bottomDivider={false}
        />

        {/* GRS: hide notifications settings for all languages and platforms
        {isNotificationsCapable && (
          <SettingsListItem
            title={loc.settings.notifications}
            iconName="notifications"
            onPress={navigateToNotificationSettings}
            testID="NotificationSettings"
            chevron
            bottomDivider={false}
          />
        )}
        */}
      </SettingsSection>
    </SettingsScrollView>
  );
};

export default NetworkSettings;
