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
            })
            .build());

    @SuppressWarnings("removal")
    public MysticArsenal() {
        IEventBus modBus = FMLJavaModLoadingContext.get().getModEventBus();
        ModItems.ITEMS.register(modBus);
        ModEntities.ENTITIES.register(modBus);
        TABS.register(modBus);
    }
}
