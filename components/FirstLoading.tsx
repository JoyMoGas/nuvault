import { ActivityIndicator, StyleSheet, View, ColorValue, ActivityIndicatorProps } from 'react-native';
import React from 'react';
import { theme } from '../constants/theme';
import Banner from '@/assets/images/Banner.svg';

type LoadingProps = {
	size?: ActivityIndicatorProps['size']; // "small" | "large" | number
	color?: ColorValue;
};

const FirstLoading: React.FC<LoadingProps> = () => {
	return (
		<View style={styles.container}>
          <Banner width={220} height={74} viewBox="60 102 190 64" />
		</View>
	);
};

export default FirstLoading;

const styles = StyleSheet.create({
	container: {
		backgroundColor: theme.colors.dark,
		justifyContent: 'center',
		alignItems: 'center',
	},
});
