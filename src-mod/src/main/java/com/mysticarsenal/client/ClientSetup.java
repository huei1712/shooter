package com.mysticarsenal.client;

import net.minecraft.client.renderer.entity.NoopRenderer;
import net.minecraft.client.renderer.entity.ThrownItemRenderer;
import net.minecraft.client.renderer.item.ItemProperties;
import net.minecraft.resources.ResourceLocation;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.EntityRenderersEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.ModEntities;
import com.mysticarsenal.ModItems;
import com.mysticarsenal.item.BloodBladeItem;
import com.mysticarsenal.item.SoulScytheItem;

@Mod.EventBusSubscriber(modid = MysticArsenal.MODID, bus = Mod.EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
public final class ClientSetup {

    @SubscribeEvent
    public static void registerRenderers(EntityRenderersEvent.RegisterRenderers event) {
        event.registerEntityRenderer(ModEntities.PHANTOM_ECHO.get(), PhantomEchoRenderer::new);
        event.registerEntityRenderer(ModEntities.CHRONO_ARROW.get(), ChronoArrowRenderer::new);
        event.registerEntityRenderer(ModEntities.THUNDER_SPEAR.get(), ThunderSpearRenderer::new);
        event.registerEntityRenderer(ModEntities.SOUL_WISP.get(), NoopRenderer::new);
        event.registerEntityRenderer(ModEntities.BLACK_HOLE.get(), BlackHoleRenderer::new);
        event.registerEntityRenderer(ModEntities.ICE_ARROW.get(), IceArrowRenderer::new);
        event.registerEntityRenderer(ModEntities.FIRE_BOSS.get(), BossRenderers.Fire::new);
        event.registerEntityRenderer(ModEntities.ICE_BOSS.get(), BossRenderers.Ice::new);
        event.registerEntityRenderer(ModEntities.NATURE_BOSS.get(), BossRenderers.Nature::new);
        event.registerEntityRenderer(ModEntities.FIRE_IMP.get(), PetRenderers.Imp::new);
        event.registerEntityRenderer(ModEntities.FROST_FOX.get(), PetRenderers.FrostFox::new);
        event.registerEntityRenderer(ModEntities.SPIRIT_BEE.get(), PetRenderers.Bee::new);
        event.registerEntityRenderer(ModEntities.METEOR.get(), ctx -> new ThrownItemRenderer<>(ctx, 2.6F, true));
    }

    @SubscribeEvent
    public static void clientSetup(FMLClientSetupEvent event) {
        event.enqueueWork(() -> {
            ItemProperties.register(ModItems.CHRONO_BOW.get(), new ResourceLocation("pull"), (stack, level, entity, seed) -> {
                if (entity == null || entity.getUseItem() != stack) return 0.0F;
                return (stack.getUseDuration() - entity.getUseItemRemainingTicks()) / 20.0F;
            });
            ItemProperties.register(ModItems.CHRONO_BOW.get(), new ResourceLocation("pulling"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.GRAVITY_HAMMER.get(), new ResourceLocation(MysticArsenal.MODID, "charging"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.TIDEFROST_BOW.get(), new ResourceLocation("pull"), (stack, level, entity, seed) -> {
                if (entity == null || entity.getUseItem() != stack) return 0.0F;
                return (stack.getUseDuration() - entity.getUseItemRemainingTicks()) / 20.0F;
            });
            ItemProperties.register(ModItems.TIDEFROST_BOW.get(), new ResourceLocation("pulling"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.SOUL_SCYTHE.get(), new ResourceLocation(MysticArsenal.MODID, "souls"),
                    (stack, level, entity, seed) -> SoulScytheItem.getSouls(stack) / (float) SoulScytheItem.MAX_SOULS);
            ItemProperties.register(ModItems.BLOOD_BLADE.get(), new ResourceLocation(MysticArsenal.MODID, "hungry"),
                    (stack, level, entity, seed) -> BloodBladeItem.isHungry(stack) ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.THUNDER_SPEAR.get(), new ResourceLocation("throwing"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
        });
    }

    private ClientSetup() {}
}
