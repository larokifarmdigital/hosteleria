import type { StaticImageData } from 'next/image';
import type { GroupFeatureIcon } from '@hosteleria/api-client';
import babyIcon from '@/assets/icons/baby.svg';
import cakeIcon from '@/assets/icons/cake.svg';
import calendarCheckIcon from '@/assets/icons/calendar-check.svg';
import cameraIcon from '@/assets/icons/camera.svg';
import carIcon from '@/assets/icons/car.svg';
import champagneIcon from '@/assets/icons/champagne.svg';
import chefHatIcon from '@/assets/icons/chef-hat.svg';
import clockIcon from '@/assets/icons/clock.svg';
import coffeeIcon from '@/assets/icons/coffee.svg';
import dogIcon from '@/assets/icons/dog.svg';
import forkKnifeIcon from '@/assets/icons/fork-knife.svg';
import giftIcon from '@/assets/icons/gift.svg';
import leafIcon from '@/assets/icons/leaf.svg';
import mapPinIcon from '@/assets/icons/map-pin.svg';
import martiniIcon from '@/assets/icons/martini.svg';
import microphoneStageIcon from '@/assets/icons/microphone-stage.svg';
import musicNotesIcon from '@/assets/icons/music-notes.svg';
import projectorScreenIcon from '@/assets/icons/projector-screen.svg';
import starIcon from '@/assets/icons/star.svg';
import sunIcon from '@/assets/icons/sun.svg';
import usersIcon from '@/assets/icons/users.svg';
import wheelchairIcon from '@/assets/icons/wheelchair.svg';
import wifiHighIcon from '@/assets/icons/wifi-high.svg';
import wineIcon from '@/assets/icons/wine.svg';

export const FEATURE_ICON_SRC: Record<GroupFeatureIcon, StaticImageData> = {
  users: usersIcon,
  chef: chefHatIcon,
  wine: wineIcon,
  clock: clockIcon,
  pin: mapPinIcon,
  star: starIcon,
  cake: cakeIcon,
  champagne: champagneIcon,
  cocktail: martiniIcon,
  coffee: coffeeIcon,
  kitchen: forkKnifeIcon,
  vegetarian: leafIcon,
  music: musicNotesIcon,
  stage: microphoneStageIcon,
  projector: projectorScreenIcon,
  wifi: wifiHighIcon,
  camera: cameraIcon,
  gift: giftIcon,
  terrace: sunIcon,
  parking: carIcon,
  accessible: wheelchairIcon,
  kids: babyIcon,
  pets: dogIcon,
  calendar: calendarCheckIcon
};
