package com.mysticarsenal.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.boss.FireBoss;
import net.minecraft.client.model.BlazeModel;
import net.minecraft.client.model.geom.ModelLayers;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.IronGolemRenderer;
import net.minecraft.client.renderer.entity.MobRenderer;
import net.minecraft.client.renderer.entity.SkeletonRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.animal.IronGolem;
import net.minecraft.world.entity.monster.AbstractSkeleton;

/** Renderer cho 3 boss: dung lai mo hinh vanilla, phong to va doi texture. */
public final class BossRenderers {
    private static ResourceLocation tex(String name) {
        return new ResourceLocation(MysticArsenal.MODID, "textures/entity/" + name + ".png");
    }

    public static class Fire extends MobRenderer<FireBoss, BlazeModel<FireBoss>> {
        private static final ResourceLocation TEX = tex("fire_boss");

        public Fire(EntityRendererProvider.Context ctx) {
            super(ctx, new BlazeModel<>(ctx.bakeLayer(ModelLayers.BLAZE)), 1.2F);
        }

        @Override
        protected void scale(FireBoss boss, PoseStack pose, float pt) {
            pose.scale(2.0F, 2.0F, 2.0F);
        }

        @Override
        protected int getBlockLightLevel(FireBoss boss, BlockPos pos) {
            return 15;
        }

        @Override
        public ResourceLocation getTextureLocation(FireBoss boss) {
            return TEX;
        }
    }

    public static class Ice extends SkeletonRenderer {
        private static final ResourceLocation TEX = tex("ice_boss");

        public Ice(EntityRendererProvider.Context ctx) {
            super(ctx);
            this.shadowRadius = 1.2F;
        }

        @Override
        protected void scale(AbstractSkeleton boss, PoseStack pose, float pt) {
            pose.scale(2.1F, 2.1F, 2.1F);
        }

        @Override
        public ResourceLocation getTextureLocation(AbstractSkeleton boss) {
            return TEX;
        }
    }

    public static class Nature extends IronGolemRenderer {
        private static final ResourceLocation TEX = tex("nature_boss");

        public Nature(EntityRendererProvider.Context ctx) {
            super(ctx);
            this.shadowRadius = 1.6F;
        }

        @Override
        protected void scale(IronGolem boss, PoseStack pose, float pt) {
            pose.scale(1.4F, 1.4F, 1.4F);
        }

        @Override
        public ResourceLocation getTextureLocation(IronGolem boss) {
            return TEX;
        }
    }

    private BossRenderers() {}
}
