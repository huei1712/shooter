package com.mysticarsenal.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mysticarsenal.MysticArsenal;
import net.minecraft.client.renderer.entity.BeeRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.FoxRenderer;
import net.minecraft.client.renderer.entity.VexRenderer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.animal.Bee;
import net.minecraft.world.entity.animal.Fox;
import net.minecraft.world.entity.monster.Vex;

/** Thu cung dung lai mo hinh vanilla (vex, cao, ong) voi texture rieng. */
public final class PetRenderers {
    private static ResourceLocation tex(String n) {
        return new ResourceLocation(MysticArsenal.MODID, "textures/entity/" + n + ".png");
    }

    public static class Imp extends VexRenderer {
        private static final ResourceLocation TEX = tex("fire_imp");

        public Imp(EntityRendererProvider.Context ctx) {
            super(ctx);
        }

        @Override
        protected void scale(Vex e, PoseStack pose, float pt) {
            pose.scale(1.15F, 1.15F, 1.15F);
        }

        @Override
        public ResourceLocation getTextureLocation(Vex e) {
            return TEX;
        }
    }

    public static class FrostFox extends FoxRenderer {
        private static final ResourceLocation TEX = tex("frost_fox");

        public FrostFox(EntityRendererProvider.Context ctx) {
            super(ctx);
        }

        @Override
        protected void scale(Fox e, PoseStack pose, float pt) {
            pose.scale(1.2F, 1.2F, 1.2F);
        }

        @Override
        public ResourceLocation getTextureLocation(Fox e) {
            return TEX;
        }
    }

    public static class Bee extends BeeRenderer {
        private static final ResourceLocation TEX = tex("spirit_bee");

        public Bee(EntityRendererProvider.Context ctx) {
            super(ctx);
        }

        @Override
        protected void scale(net.minecraft.world.entity.animal.Bee e, PoseStack pose, float pt) {
            pose.scale(1.3F, 1.3F, 1.3F);
        }

        @Override
        public ResourceLocation getTextureLocation(net.minecraft.world.entity.animal.Bee e) {
            return TEX;
        }
    }

    private PetRenderers() {}
}
