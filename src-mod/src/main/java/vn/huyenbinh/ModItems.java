package vn.huyenbinh;

import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.Tiers;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import vn.huyenbinh.item.BloodBladeItem;
import vn.huyenbinh.item.ChronoBowItem;
import vn.huyenbinh.item.GravityHammerItem;
import vn.huyenbinh.item.PhantomBladeItem;
import vn.huyenbinh.item.SoulScytheItem;
import vn.huyenbinh.item.ThunderSpearItem;

public final class ModItems {
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, HuyenBinh.MODID);

    public static final RegistryObject<Item> PHANTOM_BLADE = ITEMS.register("phantom_blade",
            () -> new PhantomBladeItem(Tiers.DIAMOND, 4, -2.4F,
                    new Item.Properties().durability(1800).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> GRAVITY_HAMMER = ITEMS.register("gravity_hammer",
            () -> new GravityHammerItem(new Item.Properties().durability(1400).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> CHRONO_BOW = ITEMS.register("chrono_bow",
            () -> new ChronoBowItem(new Item.Properties().durability(900).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> SOUL_SCYTHE = ITEMS.register("soul_scythe",
            () -> new SoulScytheItem(Tiers.DIAMOND, 5, -3.0F,
                    new Item.Properties().durability(2000).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> THUNDER_SPEAR = ITEMS.register("thunder_spear",
            () -> new ThunderSpearItem(new Item.Properties().durability(1000).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> BLOOD_BLADE = ITEMS.register("blood_blade",
            () -> new BloodBladeItem(Tiers.DIAMOND, 4, -2.2F,
                    new Item.Properties().durability(1600).rarity(Rarity.EPIC)));

    private ModItems() {}
}
