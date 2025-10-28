// data/cosplayData.ts
import { TranslationKey } from './translations';

export interface I18nString {
  en: string;
  zh: string;
}

export interface CosplayDetail {
  en: string;
  zh: string;
  prompt: string;
}

export interface CosplayCharacter {
  name: I18nString;
  keywords: string;
  details: {
    [categoryKey: string]: { // e.g., "outfits", "hats", "special_moves"
      name: I18nString; // The display name for the category, e.g., { en: "Outfits", zh: "服装" }
      options: {
        [optionKey: string]: CosplayDetail; // e.g., "classic_armor": { en: "Classic Armor", ... }
      }
    }
  }
}

export interface CosplayCharacterLibrary {
  [characterId: string]: CosplayCharacter;
}

export interface CosplayLibrary {
    name: I18nString;
    characters: CosplayCharacterLibrary;
}

export const cosplayLibraries: { [libraryId: string]: CosplayLibrary } = {
  "dc_comics": {
    name: { en: "DC Comics", zh: "DC漫画" },
    characters: {
      "wonder_woman": {
        name: { en: "Wonder Woman", zh: "神奇女侠" },
        keywords: "Wonder Woman, Diana Prince, Amazonian princess, warrior, DC Comics superheroine",
        details: {
          outfits: {
            name: { en: "Outfits", zh: "服装" },
            options: {
              "classic_armor": { en: "Classic Armor", zh: "经典盔甲", prompt: "wearing her classic red, blue, and gold armor with the eagle emblem, bulletproof bracelets, and the Lasso of Truth on her hip." },
              "golden_eagle_armor": { en: "Golden Eagle Armor", zh: "金色神鹰盔甲", prompt: "wearing the magnificent Golden Eagle Armor with large metallic wings, a golden helmet, and chest plate." },
              "themysciran_training": { en: "Themysciran Training Gear", zh: "天堂岛训练服", prompt: "in Themysciran training gear, a simpler, practical white and leather tunic with sandals." },
              "diana_prince_disguise": { en: "Diana Prince Disguise", zh: "戴安娜·普林斯便装", prompt: "as Diana Prince, in elegant civilian attire, a stylish modern dress or a sophisticated pantsuit." }
            }
          },
          actions: {
            name: { en: "Actions", zh: "动作" },
            options: {
              "match_reference": { en: "Match Reference Pose", zh: "匹配参考图姿势", prompt: ""},
              "deflecting_bullets": { en: "Deflecting Bullets", zh: "抵挡子弹", prompt: "in a dynamic pose, deflecting a volley of bullets with her indestructible bracelets, sparks flying everywhere." },
              "wielding_lasso": { en: "Wielding Lasso of Truth", zh: "挥舞真言套索", prompt: "skillfully wielding the glowing Lasso of Truth, ready to ensnare a foe." },
              "heroic_pose": { en: "Heroic Pose", zh: "英雄姿态", prompt: "standing in a powerful heroic pose on a cliff edge, cape billowing in the wind as she overlooks a city." },
              "flying": { en: "Flying", zh: "飞行", prompt: "soaring through the sky with grace and determination, clouds parting around her." }
            }
          },
          scenes: {
            name: { en: "Scenes", zh: "场景" },
            options: {
              "none": { en: "Original Background", zh: "原始背景", prompt: "" },
              "themyscira": { en: "Themyscira", zh: "天堂岛", prompt: "on the beautiful, mythical island of Themyscira, with ancient Greek architecture and lush landscapes." },
              "wwi_battlefield": { en: "World War I Battlefield", zh: "一战战场", prompt: "in the middle of a gritty World War I battlefield, a stark contrast of hope against the despair of war." },
              "modern_metropolis": { en: "Modern Metropolis", zh: "现代都市", prompt: "in a bustling modern metropolis at night, city lights reflecting off her armor." },
              "hall_of_justice": { en: "Hall of Justice", zh: "正义大厅", prompt: "inside the iconic Hall of Justice, standing alongside other heroes." }
            }
          },
          weapons: {
            name: { en: "Weapons", zh: "武器" },
            options: {
                "none": { en: "None", zh: "无", prompt: "" },
                "lasso_of_truth": { en: "Lasso of Truth", zh: "真言套索", prompt: "the Lasso of Truth" },
                "sword_shield": { en: "Sword & Shield", zh: "剑与盾", prompt: "her magical God-killer sword and Amazonian shield" }
            }
          },
          accessories: {
            name: { en: "Accessories", zh: "配饰" },
            options: {
                "none": { en: "None", zh: "无", prompt: "" },
                "tiara": { en: "Royal Tiara", zh: "皇家头冠", prompt: "her royal Amazonian tiara" },
                "bracelets_of_submission": { en: "Bracelets of Submission", zh: "屈服手镯", prompt: "her Bracelets of Submission" }
            }
          },
          atmospheres: {
            name: { en: "Atmospheres", zh: "氛围" },
            options: {
                "heroic": { en: "Heroic", zh: "英雄气概", prompt: "a heroic and inspiring atmosphere" },
                "divine": { en: "Divine", zh: "神圣", prompt: "a divine and mythical atmosphere" },
                "intense_battle": { en: "Intense Battle", zh: "激烈战斗", prompt: "an intense, action-packed battle atmosphere" }
            }
          },
          weathers: {
            name: { en: "Weathers", zh: "天气" },
            options: {
                "clear": { en: "Clear", zh: "晴朗", prompt: "clear skies" },
                "stormy": { en: "Stormy", zh: "暴风雨", prompt: "a raging thunderstorm with lightning" }
            }
          },
          times: {
            name: { en: "Times", zh: "时间" },
            options: {
                "day": { en: "Day", zh: "白天", prompt: "during the day" },
                "night": { en: "Night", zh: "夜晚", prompt: "at night" },
                "golden_hour": { en: "Golden Hour", zh: "黄金时刻", prompt: "during the golden hour at sunset" }
            }
          }
        }
      }
    }
  },
  "world_of_warcraft": {
    name: { en: "World of Warcraft", zh: "魔兽世界" },
    characters: {
      "lich_king": {
        name: { en: "Arthas Menethil (Lich King)", zh: "阿尔萨斯·米奈希尔（巫妖王）" },
        keywords: "Lich King, Arthas Menethil, Death Knight, Scourge, World of Warcraft, Warcraft 3, fallen prince",
        details: {
          outfits: {
            name: { en: "Outfits", zh: "服装" },
            options: {
              "lich_king_armor": { en: "Lich King Armor", zh: "巫妖王盔甲", prompt: "wearing the iconic, intimidating Saronite plate armor of the Lich King, covered in spikes and skull motifs, with a horned helmet and a tattered blue cape." },
              "prince_arthas": { en: "Crown Prince of Lordaeron", zh: "洛丹伦王子", prompt: "as the young Prince Arthas, in the royal plate armor of Lordaeron, blue and gold, carrying a large hammer." },
            }
          },
          actions: {
            name: { en: "Actions", zh: "动作" },
            options: {
              "match_reference": { en: "Match Reference Pose", zh: "匹配参考图姿势", prompt: ""},
              "raising_frostmourne": { en: "Raising Frostmourne", zh: "举起霜之哀伤", prompt: "raising the glowing, runic sword Frostmourne to the sky, summoning the undead." },
              "on_frozen_throne": { en: "Sitting on the Frozen Throne", zh: "坐上冰封王座", prompt: "sitting menacingly upon the Frozen Throne within the spire of Icecrown Citadel." },
              "summoning_undead": { en: "Summoning Undead", zh: "召唤亡灵", prompt: "casting a deathly blue spell, raising skeletal warriors from the frozen ground." },
              "riding_invincible": { en: "Riding Invincible", zh: "骑着无敌", prompt: "riding his undead steed, Invincible, through the snowy landscapes of Northrend." }
            }
          },
          scenes: {
            name: { en: "Scenes", zh: "场景" },
            options: {
              "none": { en: "Original Background", zh: "原始背景", prompt: "" },
              "icecrown_citadel": { en: "Icecrown Citadel", zh: "冰冠堡垒", prompt: "at the pinnacle of Icecrown Citadel, surrounded by ice, jagged rocks, and a swirling, cold sky." },
              "the_frozen_throne": { en: "The Frozen Throne", zh: "冰封王座", prompt: "at the Frozen Throne, a massive throne carved from a single block of ice, radiating immense power." },
              "stratholme": { en: "Stratholme", zh: "斯坦索姆", prompt: "in the burning, plagued city of Stratholme, during its infamous culling." },
              "northrend_wastes": { en: "Northrend Wastes", zh: "诺森德废土", prompt: "in the desolate, windswept tundra of Northrend, a lone, powerful figure." }
            }
          },
          weapons: {
            name: { en: "Weapons", zh: "武器" },
            options: {
                "none": { en: "None", zh: "无", prompt: "" },
                "frostmourne": { en: "Frostmourne", zh: "霜之哀伤", prompt: "the runeblade Frostmourne" }
            }
          },
          accessories: {
            name: { en: "Accessories", zh: "配饰" },
            options: {
                "none": { en: "None", zh: "无", prompt: "" },
                "helm_of_domination": { en: "Helm of Domination", zh: "统御之盔", prompt: "the Helm of Domination" }
            }
          },
          atmospheres: {
            name: { en: "Atmospheres", zh: "氛围" },
            options: {
                "ominous": { en: "Ominous & Cold", zh: "不祥与寒冷", prompt: "an ominous, cold, and deathly atmosphere" },
                "powerful_domination": { en: "Powerful Domination", zh: "强大统御", prompt: "an atmosphere of absolute power and domination" }
            }
          },
          weathers: {
            name: { en: "Weathers", zh: "天气" },
            options: {
                "blizzard": { en: "Blizzard", zh: "暴风雪", prompt: "a relentless blizzard" },
                "eerie_calm": { en: "Eerie Calm", zh: "诡异平静", prompt: "an eerie, supernatural calm" }
            }
          },
          times: {
            name: { en: "Times", zh: "时间" },
            options: {
                "gloomy_day": { en: "Gloomy Day", zh: "阴沉白天", prompt: "during a gloomy, overcast day" },
                "perpetual_night": { en: "Perpetual Night", zh: "永夜", prompt: "in perpetual, chilling night" }
            }
          }
        }
      }
    }
  }
};

export const freestyleOptions = {
    appearance: {
        hairstyle: {
            "long_flowing": { nameKey: "hair_style_long", prompt: "long, flowing hair" },
            "short_spiky": { nameKey: "hair_style_spiky", prompt: "short, spiky anime-style hair" },
            "elegant_updo": { nameKey: "hair_style_updo", prompt: "an elegant updo with intricate braids" },
            "cyberpunk_undercut": { nameKey: "hair_style_cyberpunk", prompt: "a futuristic cyberpunk undercut with neon highlights" },
            "dreadlocks": { nameKey: "hair_style_dreads", prompt: "a full head of detailed dreadlocks" },
            "viking_braids": { nameKey: "hair_style_viking", prompt: "intricate Viking-style braids with metal rings" },
        },
    },
    wardrobe: {
        fullSet: {
            "scifi_armor": { nameKey: "wardrobe_full_scifi_armor", prompt: "a suit of sleek, form-fitting sci-fi armor with glowing energy lines" },
            "steampunk_inventor": { nameKey: "wardrobe_full_steampunk", prompt: "a steampunk inventor's outfit with a leather vest, goggles, and brass gear accessories" },
            "raider_armor": { nameKey: "wardrobe_full_raider", prompt: "patchwork armor made of scrap metal and leather, looking like a post-apocalyptic raider" },
            "ball_gown": { nameKey: "wardrobe_full_ball_gown", prompt: "a magnificent, flowing ball gown fit for royalty" },
            "kimono": { nameKey: "wardrobe_full_kimono", prompt: "a beautiful, traditional silk kimono with intricate patterns" },
            "viking_armor": { nameKey: "wardrobe_full_viking", prompt: "a suit of weathered leather and fur Viking armor" },
            "spacesuit": { nameKey: "wardrobe_full_spacesuit", prompt: "a realistic, modern astronaut's spacesuit with a reflective visor" },
            "tuxedo": { nameKey: "wardrobe_full_tuxedo", prompt: "a classic, sharp black tuxedo" },
        },
        top: {
             "leather_jacket": { nameKey: "wardrobe_top_leather_jacket", prompt: "a rugged leather jacket over a t-shirt" },
             "corset": { nameKey: "wardrobe_top_corset", prompt: "a detailed and elegant lace corset" },
        },
        bottom: {
            "jeans": { nameKey: "wardrobe_bottom_jeans", prompt: "a pair of worn-in jeans" },
            "cargo": { nameKey: "wardrobe_bottom_cargo", prompt: "a pair of practical cargo pants with many pockets" },
        },
        shoes: {
             "combat_boots": { nameKey: "wardrobe_shoes_combat", prompt: "wearing heavy-duty combat boots" },
             "high_heels": { nameKey: "wardrobe_shoes_heels", prompt: "wearing elegant stiletto high heels" },
             "sandals": { nameKey: "wardrobe_shoes_sandals", prompt: "wearing ancient-style leather sandals" },
             "cybernetic_boots": { nameKey: "wardrobe_shoes_cybernetic", prompt: "wearing high-tech cybernetic boots" },
        },
        headwear: {
            "top_hat": { nameKey: "wardrobe_head_top_hat", prompt: "a Steampunk-style top hat with goggles and gears" },
            "tiara": { nameKey: "wardrobe_head_tiara", prompt: "a delicate, glowing Elven tiara" },
            "gas_mask": { nameKey: "wardrobe_head_gas_mask", prompt: "a gritty, post-apocalyptic gas mask" },
            "hood": { nameKey: "wardrobe_head_hood", prompt: "a mysterious, dark assassin's hood" },
            "none": { nameKey: "item_none", prompt: "" },
        }
    },
    items: {
        weapon: {
            "glowing_sword": { nameKey: "item_weapon_glowing_sword", prompt: "wielding a sword with a blade that glows with magical energy" },
            "hightech_rifle": { nameKey: "item_weapon_hightech_rifle", prompt: "holding a large, complex high-tech sniper rifle" },
            "none": { nameKey: "item_none", prompt: "" }
        },
        magicTreasure: {
            "spellbook": { nameKey: "item_magic_spellbook", prompt: "reading from an ancient, leather-bound spellbook with glowing runes" },
            "amulet": { nameKey: "item_treasure_aod", prompt: "wearing a powerful, glowing amulet around their neck" },
            "none": { nameKey: "item_none", prompt: "" }
        },
        spiritBeast: {
            "mechanical_companion": { nameKey: "item_pet_mechanical", prompt: "accompanied by a small, robotic or clockwork animal companion" },
            "dragon_pet": { nameKey: "item_pet_dragon", prompt: "with a small, friendly baby dragon perched on their shoulder" },
            "none": { nameKey: "item_none", prompt: "" }
        },
        summon: {
            "phoenix": { nameKey: "item_summon_phoenix", prompt: "in the process of summoning a majestic phoenix of fire" },
            "none": { nameKey: "item_none", prompt: "" }
        }
    },
    environment: {
        scene: {
            "cyberpunk_city": { nameKey: "env_scene_cyberpunk", prompt: "in a rain-slicked cyberpunk city street at night, with towering neon-lit skyscrapers" },
            "enchanted_forest": { nameKey: "env_scene_enchanted_forest", prompt: "in a mystical, enchanted forest with glowing mushrooms and ancient, mossy trees" },
            "volcanic_lair": { nameKey: "env_scene_volcanic_lair", prompt: "inside a villain's lair within an active volcano, with rivers of lava and obsidian structures" },
            "spaceship_bridge": { nameKey: "env_scene_spaceship", prompt: "on the command bridge of a futuristic starship, overlooking a nebula through a large viewport" },
            "baroque_ballroom": { nameKey: "env_scene_ballroom", prompt: "in a grand, ornate baroque-style ballroom during a masquerade party" },
        },
        weather: {
            "clear_skies": { nameKey: "env_weather_clear", prompt: "with clear skies" },
            "light_rain": { nameKey: "env_weather_rain", prompt: "with a light rain falling" },
            "thunderstorm": { nameKey: "env_weather_storm", prompt: "during a heavy thunderstorm with lightning in the background" },
            "snowfall": { nameKey: "env_weather_snow", prompt: "with a gentle snowfall" },
            "thick_fog": { nameKey: "env_weather_fog", prompt: "shrouded in thick, mysterious fog" },
        },
        time: {
            "golden_hour": { nameKey: "env_time_golden", prompt: "during the golden hour, with warm, soft light" },
            "high_noon": { nameKey: "env_time_noon", prompt: "at high noon, with harsh, direct sunlight" },
            "blue_hour": { nameKey: "env_time_blue", prompt: "just after sunset" },
            "midnight": { nameKey: "env_time_midnight", prompt: "at midnight, lit only by the moon and stars" },
        }
    },
    action: {
        pose: {
            "heroic_stance": { nameKey: "action_pose_heroic", prompt: "standing in a classic heroic pose, looking determined" },
            "dynamic_combat": { nameKey: "action_pose_combat", prompt: "in the middle of a dynamic combat sequence, dodging or attacking" },
            "quiet_contemplation": { nameKey: "action_pose_contemplation", prompt: "sitting in quiet contemplation, looking thoughtful" },
            "crouched_ready": { nameKey: "action_pose_ready", prompt: "crouched down, as if ready to spring into action" },
        },
        ultimate: {
             "galaxy_punch": { nameKey: "action_ultimate_galaxy", prompt: "unleashing a punch with the force of an imploding galaxy, energy warping around their fist" },
             "none": { nameKey: "item_none", prompt: "" }
        },
        forbiddenArt: {
            "shadow_summon": { nameKey: "action_forbidden_shadow", prompt: "chanting a forbidden incantation to summon a terrifying beast made of pure shadow and despair" },
            "none": { nameKey: "item_none", prompt: "" }
        }
    }
};

export const realismEngines = {
    cinematic: {
        nameKey: "realismEngine_cinematic" as TranslationKey,
        prompt: `
**ARTISTIC FINISH: CINEMATIC VFX**
Simulate a high-budget creature feature film. The subject must have tangible, physical realism. 
- **Texture:** Skin, fur, or scales must have micro-details. Add grime, scars, or moisture to enhance realism. 
- **Lighting:** Use dramatic, cinematic lighting (e.g., strong rim light, deep shadows) to create a moody, atmospheric shot. Emulate lighting from a professional film set.
- **Integration:** The subject must be perfectly integrated into the environment, with realistic shadows and reflections. The final image should look like a still frame from a movie directed by Guillermo del Toro or Denis Villeneuve.`
    },
    photography: {
        nameKey: "realismEngine_photography" as TranslationKey,
        prompt: `
**ARTISTIC FINISH: DIGITAL PHOTOGRAPHY**
Simulate a professional magazine photoshoot. The goal is a clean, hyper-realistic photograph.
- **Camera Simulation:** Emulate a high-end medium-format camera like a Hasselblad X2D with a prime lens (e.g., 85mm f/1.4). Create a shallow depth of field, with sharp focus on the subject's eyes.
- **Lighting:** Use studio-quality lighting like ARRI Skypanels or Profoto strobes to create a flattering, high-fashion look. The lighting must be flawless and intentional.
- **Post-Processing:** The final image must be perfectly color-graded and retouched, suitable for a Vogue or Vanity Fair cover.`
    },
    cgi: {
        nameKey: "realismEngine_cgi" as TranslationKey,
        prompt: `
**ARTISTIC FINISH: HYPER-DETAILED CGI**
Render a flawless, ultra-realistic CGI character suitable for a next-generation video game.
- **Engine Emulation:** The render quality must match Unreal Engine 5 using Path Tracing and Lumen for global illumination.
- **Materials:** Use a full PBR (Physically-Based Rendering) workflow. Materials should have detailed 8k textures, normal maps, and accurate roughness/metallic values.
- **Detail Level:** The image must be hyper-detailed. Every screw on armor, every pore on skin, every fiber on cloth must be visible. The final render should be at a minimum of 4K resolution.`
    },
    ghibli: {
        nameKey: "realismEngine_ghibli" as TranslationKey,
        prompt: `
**ARTISTIC FINISH: GHIBLI STYLE**
Discard photorealism. Your primary goal is to emulate the art style of Studio Ghibli.
- **Backgrounds:** Create a beautiful, painterly watercolor background with lush, vibrant nature.
- **Characters:** Draw the character with the distinct Ghibli look: simple, expressive faces, soft lines, and cel-shading.
- **Atmosphere:** The overall mood should be whimsical, nostalgic, and heartwarming.`
    },
    '80s_anime': {
        nameKey: "realismEngine_80s_anime" as TranslationKey,
        prompt: `
**ARTISTIC FINISH: 80s ANIME STYLE**
Discard photorealism. Your primary goal is to emulate the aesthetic of a high-quality 1980s anime film.
- **Linework:** Use distinct, hand-drawn linework with some variation in thickness.
- **Coloring:** Use cel-shading with a slightly muted, vintage color palette.
- **Effects:** Add a subtle film grain effect and lens flares typical of the era. The style should be reminiscent of films like 'Akira' or 'Vampire Hunter D'.`
    }
};