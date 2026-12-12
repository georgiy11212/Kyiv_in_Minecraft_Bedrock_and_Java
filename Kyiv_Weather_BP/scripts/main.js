import { world, system } from "@minecraft/server";

const WEATHER_PRESETS = {
  clear: {
    weather: "Clear",
    fog: "kyiv:clear_atmosphere",
    sound: null,
    particle: null,
    label: "Ясно над Києвом — чисте небо та легка прозорість над Дніпром"
  },
  rain: {
    weather: "Rain",
    fog: "kyiv:overcast_fog",
    sound: "ambient.weather.rain",
    particle: "minecraft:water_splash_particle",
    label: "Дрібний київський дощ — хмари над містом і мокрий асфальт"
  },
  storm: {
    weather: "Thunder",
    fog: "kyiv:storm_fog",
    sound: "ambient.weather.thunder",
    particle: "minecraft:basic_smoke_particle",
    label: "Гроза та пориви вітру — важке небо над схилами Дніпра"
  },
  mist: {
    weather: "Clear",
    fog: "kyiv:morning_mist",
    sound: "ambient.cave",
    particle: "minecraft:basic_smoke_particle",
    label: "Ранковий серпанок над Дніпром — м'який туман і тиша"
  },
  sunset: {
    weather: "Clear",
    fog: "kyiv:sunset_haze",
    sound: null,
    particle: null,
    label: "Золотий захід сонця над правим берегом — тепле світло й затишок"
  },
  night: {
    weather: "Clear",
    fog: "kyiv:kyiv_night",
    sound: null,
    particle: null,
    label: "Нічний Київ — глибоке синьо-сіре світло та спокій"
  }
};

let autoMode = true;
let currentPresetKey = "clear";

function spawnAtmosphereParticles(player, particleId) {
  if (!particleId) return;
  const loc = player.location;
  for (let i = 0; i < 6; i++) {
    const ox = (Math.random() - 0.5) * 14;
    const oz = (Math.random() - 0.5) * 14;
    const oy = Math.random() * 4;
    try {
      player.dimension.spawnParticle(particleId, {
        x: loc.x + ox,
        y: loc.y + oy,
        z: loc.z + oz
      });
    } catch (_) {}
  }
}

function applyWeatherPreset(key, silent = false) {
  const preset = WEATHER_PRESETS[key];
  if (!preset) return false;

  currentPresetKey = key;
  const overworld = world.getDimension("overworld");
  overworld.runCommand(`weather ${preset.weather} 6000`);

  for (const player of world.getAllPlayers()) {
    player.runCommand("fog @s remove kyiv_weather");
    player.runCommand(`fog @s push ${preset.fog} kyiv_weather`);
    if (preset.sound && !silent) {
      player.runCommand(`playsound ${preset.sound} @s ~ ~ ~ 0.3 1.0`);
    }
    if (!silent) {
      player.sendMessage(`§b[Київ Погода]§r ${preset.label}`);
    }
  }
  return true;
}

function pickKyivVibeWeather() {
  const time = world.getTimeOfDay();
  const roll = Math.random();

  if (time >= 22500 || time <= 1500) {
    return roll < 0.65 ? "mist" : "clear";
  }
  if (time > 1500 && time < 11500) {
    if (roll < 0.52) return "clear";
    if (roll < 0.82) return "rain";
    return "storm";
  }
  if (time >= 11500 && time <= 13500) {
    return roll < 0.7 ? "sunset" : "rain";
  }
  if (roll < 0.65) return "night";
  if (roll < 0.85) return "mist";
  return "rain";
}

system.runInterval(() => {
  if (!autoMode) return;
  const nextKey = pickKyivVibeWeather();
  if (nextKey !== currentPresetKey) {
    applyWeatherPreset(nextKey);
  }
}, 4200);

system.runInterval(() => {
  const preset = WEATHER_PRESETS[currentPresetKey];
  if (!preset || !preset.particle) return;
  for (const player of world.getAllPlayers()) {
    spawnAtmosphereParticles(player, preset.particle);
  }
}, 12);

world.beforeEvents.chatSend.subscribe((event) => {
  const msg = event.message.trim().toLowerCase();
  if (!msg.startsWith("!weather")) return;

  event.cancel = true;
  const arg = msg.split(" ")[1];

  system.run(() => {
    if (arg === "status") {
      const modeText = autoMode ? "§aАВТО§r" : "§eРУЧНИЙ§r";
      const cur = WEATHER_PRESETS[currentPresetKey];
      event.sender.sendMessage(`§b[Київ Погода]§r Режим: ${modeText} | Зараз: §f${currentPresetKey}§r — ${cur.label}`);
      return;
    }

    if (arg === "auto") {
      autoMode = true;
      const nextKey = pickKyivVibeWeather();
      applyWeatherPreset(nextKey);
      event.sender.sendMessage("§a[Київ Погода]§r Увімкнено авторежим погоди та освітлення Києва.");
      return;
    }

    if (applyWeatherPreset(arg)) {
      autoMode = false;
      event.sender.sendMessage("§7(Автозміну призупинено — напиши §f!weather auto§7, щоб повернути)");
    } else {
      event.sender.sendMessage(
        "§eКоманди: §f!weather clear | rain | storm | mist | sunset | night | auto | status"
      );
    }
  });
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) {
    const preset = WEATHER_PRESETS[currentPresetKey] || WEATHER_PRESETS.clear;
    player.runCommand(`fog @s push ${preset.fog} kyiv_weather`);
    player.sendMessage("§b[Київ Погода]§r Вітаємо у Києві! Напиши §f!weather status§r або §f!weather sunset§r.");
  }
});