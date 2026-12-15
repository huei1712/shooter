package com.mysticarsenal;

import com.mysticarsenal.armor.ElementArmorItem;
import com.mysticarsenal.armor.ModArmorMaterials;
import com.mysticarsenal.item.GaiaStaffItem;
import com.mysticarsenal.item.InfernoGreatswordItem;
import com.mysticarsenal.item.ShrineCompassItem;
import com.mysticarsenal.item.TidefrostBowItem;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.Tiers;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import com.mysticarsenal.item.BloodBladeItem;
import com.mysticarsenal.item.ChronoBowItem;
import com.mysticarsenal.item.DragonFangItem;
import com.mysticarsenal.item.StarfallScepterItem;
import com.mysticarsenal.item.VoidBladeItem;
import com.mysticarsenal.item.GravityHammerItem;
import com.mysticarsenal.item.PhantomBladeItem;
import com.mysticarsenal.item.SoulScytheItem;
import com.mysticarsenal.item.ThunderSpearItem;

public final class ModItems {
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, MysticArsenal.MODID);

    public static final RegistryObject<Item> PHANTOM_BLADE = ITEMS.register("phantom_blade",
            () -> new PhantomBladeItem(Tiers.NETHERITE, 6, -2.4F,
                    new Item.Properties().durability(2600).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> GRAVITY_HAMMER = ITEMS.register("gravity_hammer",
            () -> new GravityHammerItem(new Item.Properties().durability(2200).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> CHRONO_BOW = ITEMS.register("chrono_bow",
            () -> new ChronoBowItem(new Item.Properties().durability(1500).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> SOUL_SCYTHE = ITEMS.register("soul_scythe",
            () -> new SoulScytheItem(Tiers.NETHERITE, 8, -2.8F,
                    new Item.Properties().durability(2800).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> THUNDER_SPEAR = ITEMS.register("thunder_spear",
            () -> new ThunderSpearItem(new Item.Properties().durability(1800).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> BLOOD_BLADE = ITEMS.register("blood_blade",
            () -> new BloodBladeItem(Tiers.NETHERITE, 7, -2.2F,
                    new Item.Properties().durability(2400).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> VOID_BLADE = ITEMS.register("void_blade",
            () -> new VoidBladeItem(Tiers.NETHERITE, 9, -2.6F,
                    new Item.Properties().durability(3000).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> STARFALL_SCEPTER = ITEMS.register("starfall_scepter",
            () -> new StarfallScepterItem(new Item.Properties().durability(2400).fireResistant().rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> DRAGON_FANG = ITEMS.register("dragon_fang",
            () -> new DragonFangItem(Tiers.NETHERITE, 8, -2.0F,
                    new Item.Properties().durability(3000).fireResistant().rarity(Rarity.EPIC)));

    // ---- Vu khi boss
    public static final RegistryObject<Item> INFERNO_GREATSWORD = ITEMS.register("inferno_greatsword",
            () -> new InfernoGreatswordItem(Tiers.NETHERITE, 12, -2.8F,
                    new Item.Properties().durability(4000).fireResistant().rarity(Rarity.EPIC)));
    public static final RegistryObject<Item> TIDEFROST_BOW = ITEMS.register("tidefrost_bow",
            () -> new TidefrostBowItem(new Item.Properties().durability(3000).fireResistant().rarity(Rarity.EPIC)));
    public static final RegistryObject<Item> GAIA_STAFF = ITEMS.register("gaia_staff",
            () -> new GaiaStaffItem(new Item.Properties().durability(3500).fireResistant().rarity(Rarity.EPIC)));

    // ---- Loi nguyen to (roi tu boss) va la ban
    public static final RegistryObject<Item> INFERNO_CORE = ITEMS.register("inferno_core", ModItems::core);
    public static final RegistryObject<Item> FROST_CORE = ITEMS.register("frost_core", ModItems::core);
    public static final RegistryObject<Item> VERDANT_CORE = ITEMS.register("verdant_core", ModItems::core);
    public static final RegistryObject<Item> SHRINE_COMPASS = ITEMS.register("shrine_compass",
            () -> new ShrineCompassItem(new Item.Properties().stacksTo(1).rarity(Rarity.RARE)));

    // ---- Giap nguyen to
    public static final RegistryObject<Item> INFERNO_HELMET = armor("inferno_helmet", ModArmorMaterials.INFERNO, ArmorItem.Type.HELMET, Element.FIRE);
    public static final RegistryObject<Item> INFERNO_CHESTPLATE = armor("inferno_chestplate", ModArmorMaterials.INFERNO, ArmorItem.Type.CHESTPLATE, Element.FIRE);
    public static final RegistryObject<Item> INFERNO_LEGGINGS = armor("inferno_leggings", ModArmorMaterials.INFERNO, ArmorItem.Type.LEGGINGS, Element.FIRE);
    public static final RegistryObject<Item> INFERNO_BOOTS = armor("inferno_boots", ModArmorMaterials.INFERNO, ArmorItem.Type.BOOTS, Element.FIRE);
    public static final RegistryObject<Item> FROST_HELMET = armor("frost_helmet", ModArmorMaterials.FROST, ArmorItem.Type.HELMET, Element.FROST);
    public static final RegistryObject<Item> FROST_CHESTPLATE = armor("frost_chestplate", ModArmorMaterials.FROST, ArmorItem.Type.CHESTPLATE, Element.FROST);
    public static final RegistryObject<Item> FROST_LEGGINGS = armor("frost_leggings", ModArmorMaterials.FROST, ArmorItem.Type.LEGGINGS, Element.FROST);
    public static final RegistryObject<Item> FROST_BOOTS = armor("frost_boots", ModArmorMaterials.FROST, ArmorItem.Type.BOOTS, Element.FROST);
    public static final RegistryObject<Item> VERDANT_HELMET = armor("verdant_helmet", ModArmorMaterials.VERDANT, ArmorItem.Type.HELMET, Element.NATURE);
    public static final RegistryObject<Item> VERDANT_CHESTPLATE = armor("verdant_chestplate", ModArmorMaterials.VERDANT, ArmorItem.Type.CHESTPLATE, Element.NATURE);
    public static final RegistryObject<Item> VERDANT_LEGGINGS = armor("verdant_leggings", ModArmorMaterials.VERDANT, ArmorItem.Type.LEGGINGS, Element.NATURE);
    public static final RegistryObject<Item> VERDANT_BOOTS = armor("verdant_boots", ModArmorMaterials.VERDANT, ArmorItem.Type.BOOTS, Element.NATURE);

    // ---- Ngoc khảm
    public static final RegistryObject<Item> BLOOD_GEM = gem(com.mysticarsenal.gem.GemType.BLOOD);
    public static final RegistryObject<Item> EMBER_GEM = gem(com.mysticarsenal.gem.GemType.EMBER);
    public static final RegistryObject<Item> FROST_GEM = gem(com.mysticarsenal.gem.GemType.FROST);
    public static final RegistryObject<Item> STORM_GEM = gem(com.mysticarsenal.gem.GemType.STORM);
    public static final RegistryObject<Item> VENOM_GEM = gem(com.mysticarsenal.gem.GemType.VENOM);
    public static final RegistryObject<Item> FURY_GEM = gem(com.mysticarsenal.gem.GemType.FURY);

    // ---- Linh thach goi thu cung (roi tu boss)
    public static final RegistryObject<Item> FIRE_IMP_STONE = ITEMS.register("fire_imp_stone",
            () -> new com.mysticarsenal.pet.PetStoneItem(ModEntities.FIRE_IMP, "fire_imp", new Item.Properties().stacksTo(1).rarity(Rarity.EPIC).fireResistant()));
    public static final RegistryObject<Item> FROST_FOX_STONE = ITEMS.register("frost_fox_stone",
            () -> new com.mysticarsenal.pet.PetStoneItem(ModEntities.FROST_FOX, "frost_fox", new Item.Properties().stacksTo(1).rarity(Rarity.EPIC).fireResistant()));
    public static final RegistryObject<Item> SPIRIT_BEE_STONE = ITEMS.register("spirit_bee_stone",
            () -> new com.mysticarsenal.pet.PetStoneItem(ModEntities.SPIRIT_BEE, "spirit_bee", new Item.Properties().stacksTo(1).rarity(Rarity.EPIC).fireResistant()));

    private static RegistryObject<Item> gem(com.mysticarsenal.gem.GemType type) {
        return ITEMS.register(type.id, () -> new com.mysticarsenal.gem.GemItem(type, new Item.Properties().rarity(Rarity.RARE)));
    }

    private static Item core() {
        return new Item(new Item.Properties().rarity(Rarity.EPIC).fireResistant()) {
            @Override
            public boolean isFoil(net.minecraft.world.item.ItemStack stack) {
                return true;
            }
        };
    }

    private static RegistryObject<Item> armor(String name, ModArmorMaterials mat, ArmorItem.Type type, Element element) {
        return ITEMS.register(name, () -> new ElementArmorItem(mat, type, element,
                new Item.Properties().fireResistant().rarity(Rarity.EPIC)));
    }

    private ModItems() {}
}
