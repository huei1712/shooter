package vn.huyenbinh;

import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.Tiers;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import vn.huyenbinh.item.ChronoBowItem;
import vn.huyenbinh.item.GravityHammerItem;
import vn.huyenbinh.item.PhantomBladeItem;

public final class ModItems {
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, HuyenBinh.MODID);

    public static final RegistryObject<Item> PHANTOM_BLADE = ITEMS.register("phantom_blade",
            () -> new PhantomBladeItem(Tiers.DIAMOND, 4, -2.4F,
                    new Item.Properties().durability(1800).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> GRAVITY_HAMMER = ITEMS.register("gravity_hammer",
            () -> new GravityHammerItem(new Item.Properties().durability(1400).rarity(Rarity.EPIC)));

    public static final RegistryObject<Item> CHRONO_BOW = ITEMS.register("chrono_bow",
            () -> new ChronoBowItem(new Item.Properties().durability(900).rarity(Rarity.EPIC)));

    private ModItems() {}
}
