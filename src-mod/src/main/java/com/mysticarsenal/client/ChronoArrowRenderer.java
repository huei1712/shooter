package com.mysticarsenal.client;

import net.minecraft.client.renderer.entity.ArrowRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.entity.ChronoArrowEntity;

public class ChronoArrowRenderer extends ArrowRenderer<ChronoArrowEntity> {
    private static final ResourceLocation TEXTURE = new ResourceLocation(MysticArsenal.MODID, "textures/entity/chrono_arrow.png");

    public ChronoArrowRenderer(EntityRendererProvider.Context ctx) {
        super(ctx);
    }

    @Override
    protected int getBlockLightLevel(ChronoArrowEntity arrow, BlockPos pos) {
        return 15; // mui ten phat sang
    }

    @Override
    public ResourceLocation getTextureLocation(ChronoArrowEntity arrow) {
        return TEXTURE;
    }
}
