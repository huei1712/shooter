package com.mysticarsenal;

import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.RegistryObject;

@Mod(MysticArsenal.MODID)
public class MysticArsenal {
    public static final String MODID = "mysticarsenal";

    public static final DeferredRegister<CreativeModeTab> TABS = DeferredRegister.create(Registries.CREATIVE_MODE_TAB, MODID);

    public static final RegistryObject<CreativeModeTab> TAB = TABS.register("main", () -> CreativeModeTab.builder()
            .title(Component.translatable("itemGroup.mysticarsenal"))
            .icon(() -> new ItemStack(ModItems.PHANTOM_BLADE.get()))
            .displayItems((params, out) -> {
                out.accept(ModItems.PHANTOM_BLADE.get());
                out.accept(ModItems.GRAVITY_HAMMER.get());
                out.accept(ModItems.CHRONO_BOW.get());
                out.accept(ModItems.SOUL_SCYTHE.get());
                out.accept(ModItems.THUNDER_SPEAR.get());
                out.accept(ModItems.BLOOD_BLADE.get());
                out.accept(ModItems.VOID_BLADE.get());
                out.accept(ModItems.STARFALL_SCEPTER.get());
                out.accept(ModItems.DRAGON_FANG.get());
                out.accept(ModItems.INFERNO_GREATSWORD.get());
                out.accept(ModItems.TIDEFROST_BOW.get());
                out.accept(ModItems.GAIA_STAFF.get());
                out.accept(ModItems.INFERNO_CORE.get());
                out.accept(ModItems.FROST_CORE.get());
                out.accept(ModItems.VERDANT_CORE.get());
                out.accept(ModItems.SHRINE_COMPASS.get());
                for (var a : java.util.List.of(ModItems.BLOOD_GEM, ModItems.EMBER_GEM, ModItems.FROST_GEM, ModItems.STORM_GEM, ModItems.VENOM_GEM,
                        ModItems.FURY_GEM, ModItems.FIRE_IMP_STONE, ModItems.FROST_FOX_STONE, ModItems.SPIRIT_BEE_STONE)) {
                    out.accept(a.get());
                }
                for (var a : java.util.List.of(ModItems.INFERNO_HELMET, ModItems.INFERNO_CHESTPLATE, ModItems.INFERNO_LEGGINGS, ModItems.INFERNO_BOOTS,
                        ModItems.FROST_HELMET, ModItems.FROST_CHESTPLATE, ModItems.FROST_LEGGINGS, ModItems.FROST_BOOTS,
                        ModItems.VERDANT_HELMET, ModItems.VERDANT_CHESTPLATE, ModItems.VERDANT_LEGGINGS, ModItems.VERDANT_BOOTS)) {
                    out.accept(a.get());
                }
            })
            .build());

    private void attributes(net.minecraftforge.event.entity.EntityAttributeCreationEvent event) {
        event.put(ModEntities.FIRE_BOSS.get(), com.mysticarsenal.boss.FireBoss.createAttributes().build());
        event.put(ModEntities.ICE_BOSS.get(), com.mysticarsenal.boss.IceBoss.createAttributes().build());
        event.put(ModEntities.NATURE_BOSS.get(), com.mysticarsenal.boss.NatureBoss.createAttributes().build());
        event.put(ModEntities.FIRE_IMP.get(), com.mysticarsenal.pet.FireImp.createAttributes().build());
        event.put(ModEntities.FROST_FOX.get(), com.mysticarsenal.pet.FrostFox.createAttributes().build());
        event.put(ModEntities.SPIRIT_BEE.get(), com.mysticarsenal.pet.SpiritBee.createAttributes().build());
    }

    @SuppressWarnings("removal")
    public MysticArsenal() {
        IEventBus modBus = FMLJavaModLoadingContext.get().getModEventBus();
        ModBlocks.BLOCKS.register(modBus);
        ModItems.ITEMS.register(modBus);
        com.mysticarsenal.world.ModStructures.TYPES.register(modBus);
        com.mysticarsenal.world.ModStructures.PIECES.register(modBus);
        modBus.addListener(this::attributes);
        ModSounds.SOUNDS.register(modBus);
        ModBlocks.BLOCK_ENTITIES.register(modBus);
        com.mysticarsenal.net.ModNetwork.register();
        ModEntities.ENTITIES.register(modBus);
        TABS.register(modBus);
    }
}
