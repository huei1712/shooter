package com.mysticarsenal.item;

import com.mysticarsenal.MysticArsenal;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.TagKey;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.structure.Structure;

import javax.annotation.Nullable;
import java.util.List;

/** La Ban Den Co: chi duong toi den nguyen to gan nhat trong chieu khong gian hien tai. */
public class ShrineCompassItem extends Item {
    private static final String[] SHRINES = {"fire_shrine", "frost_shrine", "nature_shrine"};
    private static final String[] DIRS = {"south", "southwest", "west", "northwest", "north", "northeast", "east", "southeast"};

    public ShrineCompassItem(Properties props) {
        super(props);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (level instanceof ServerLevel server) {
            boolean any = false;
            for (String id : SHRINES) {
                TagKey<Structure> tag = TagKey.create(Registries.STRUCTURE, new ResourceLocation(MysticArsenal.MODID, id));
                BlockPos found = server.findNearestMapStructure(tag, player.blockPosition(), 64, false);
                if (found == null) continue;
                any = true;
                double dx = found.getX() - player.getX(), dz = found.getZ() - player.getZ();
                int dist = (int) Math.sqrt(dx * dx + dz * dz);
                float yaw = (float) (Mth.atan2(-dx, dz) * (180F / Math.PI));
                int idx = Math.floorMod(Math.round(yaw / 45F), 8);
                player.displayClientMessage(Component.translatable("msg.mysticarsenal.compass",
                        Component.translatable("structure.mysticarsenal." + id), dist,
                        Component.translatable("dir.mysticarsenal." + DIRS[idx])).withStyle(ChatFormatting.AQUA), false);
            }
            if (!any) {
                player.displayClientMessage(Component.translatable("msg.mysticarsenal.compass_none").withStyle(ChatFormatting.GRAY), false);
            }
            server.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.AMETHYST_BLOCK_RESONATE, SoundSource.PLAYERS, 1.0F, 1.0F);
        }
        player.getCooldowns().addCooldown(this, 60);
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.shrine_compass.desc").withStyle(ChatFormatting.GRAY));
    }
}
