package com.mysticarsenal;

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

    private ModItems() {}
}
