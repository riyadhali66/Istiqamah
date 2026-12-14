import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Browser } from '@capacitor/browser';
import { StatusBar } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { registerPlugin } from '@capacitor/core';
// 2.29.0: Istiqamah's own Android plugin for the rich prayer card (android/app/src/main/java/.../PrayerCardPlugin.java).
const PrayerCard=registerPlugin('PrayerCard');
window.IstiqamahPlugins={App,LocalNotifications,Filesystem,Share,Browser,StatusBar,SplashScreen,TextToSpeech,KeepAwake,PrayerCard};
