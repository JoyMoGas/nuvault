import React from 'react';
import { View, Text, Image, StyleSheet, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import ScreenWrapper from '@/components/ScreenWrapper';
import { theme } from '@/constants/theme';
import { hp, wp } from '@/helpers/common';
import Banner from '@/assets/images/Banner.svg';
import NuvaultLogo from '@/assets/images/NuvaultLogoNoBackground.png';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/Button';

const Welcome = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Routes = {
    SIGN_UP: '/signUp',
    LOGIN: '/login',
    WELCOME: '/welcome',
  } as const;

  type RouteKeys = keyof typeof Routes;

  const navigate = (route: RouteKeys) => router.push(Routes[route]);


  return (
    <ScreenWrapper bg={theme.colors.dark}>
      <StatusBar style="light" />
      <View style={styles.container}>
        <View style={styles.logoContainer}>
          <Banner width={220} height={74} viewBox="60 102 190 64" />
        </View>

        <View pointerEvents="none" style={styles.heroLogoContainer}>
          <View style={styles.heroGlow} />
          <Image
            source={NuvaultLogo}
            style={styles.heroLogoImage}
            resizeMode="contain"
          />
        </View>

        <View
          style={[
            styles.infoContainer,
            { paddingBottom: Math.max(insets.bottom, hp(3)) },
          ]}
        >
          <View style={styles.textContainer}>
            <Text style={styles.title}>
              Manage all your{'\n'}passwords in one{'\n'}safe place.
            </Text>
            <Text style={styles.punchline}>
              Your digital vault to store, organize and protect your credentials—anytime, anywhere.
            </Text>
          </View>
          <View style={styles.footer}>
					<Button 
						title="Getting Started"
            textStyle={{color: theme.colors.dark}}
						buttonStyle={{width: '100%'}}
						onPress={()=> navigate('SIGN_UP')}
            
					/>
					<View style={styles.bottomTextContainer}>
						<Text style={styles.loginText}>
							Already have an account?
						</Text>
						<Pressable onPress={() => navigate('LOGIN')} hitSlop={12}>
							<Text style={[styles.loginText, {color: theme.colors.primary, fontWeight: theme.fonts.semibold}]}>
								Login
							</Text>
						</Pressable>
					</View>
				</View>
        </View>
        
      </View>
    </ScreenWrapper>
  );
};

export default Welcome;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: theme.colors.dark,
  },
  logoContainer: {
    alignItems: 'center',
    paddingTop: hp(6),
    zIndex: 2, // El logo debe estar por encima de todo
  },
  heroLogoContainer: {
    position: 'absolute',
    top: hp(18),
    width: wp(70),
    height: hp(30),
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 212, 0, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 212, 0, 0.18)',
  },
  heroLogoImage: {
    width: 230,
    height: 200,
  },
  infoContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    minHeight: hp(45),
    paddingHorizontal: wp(6),
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  textContainer: {
    alignItems: 'flex-start'
  },
  title: {
    color: theme.colors.textLight,
    fontSize: theme.size.title,
    fontWeight: 'bold',
    marginBottom: hp(1),
  },
  punchline: {
    fontSize: theme.size.subtitle,
    color: theme.colors.textLight,
  },
  
	footer: {
    marginTop: hp(1.5),
		gap: 20,
		width: '100%'
	},

	bottomTextContainer: {
		flexDirection: 'row',
		justifyContent: 'center',
		alignItems: 'center',
		gap: 5
	},

	loginText: {
		textAlign: 'center',
		color: theme.colors.textLight,
		fontSize: hp(1.6)
	}
});
