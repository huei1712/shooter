package com.mysticarsenal.boss;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.List;

public final class BossUtil {
    /** Roi vu khi boss + 4 loi nguyen to; vat pham phat sang va ton tai lau. */
    public static void dropRewards(LivingEntity boss, Item weapon, Item core, Item petStone) {
        drop(boss, new ItemStack(weapon));
        drop(boss, new ItemStack(core, 4));
        drop(boss, new ItemStack(petStone));
    }

    private static void drop(LivingEntity boss, ItemStack stack) {
        ItemEntity item = boss.spawnAtLocation(stack, 1.0F);
        if (item != null) {
            item.setExtendedLifetime();
            item.setGlowingTag(true);
            item.setInvulnerable(true);
        }
    }

    public static List<Player> playersNear(LivingEntity boss, double radius) {
        return boss.level().getEntitiesOfClass(Player.class, boss.getBoundingBox().inflate(radius),
                p -> p.isAlive() && !p.isSpectator() && !p.isCreative());
    }

    /** Tim do cao mat dat gan y (giong cach Evoker dat nanh) de dat hieu ung xuong dat. */
    public static double groundY(Level level, double x, double z, double minY, double maxY) {
        BlockPos pos = BlockPos.containing(x, maxY, z);
        do {
            BlockPos below = pos.below();
            BlockState state = level.getBlockState(below);
            if (state.isFaceSturdy(level, below, Direction.UP)) {
                double extra = 0;
                if (!level.isEmptyBlock(pos)) {
                    VoxelShape shape = level.getBlockState(pos).getCollisionShape(level, pos);
                    if (!shape.isEmpty()) extra = shape.max(Direction.Axis.Y);
                }
                return pos.getY() + extra;
            }
            pos = pos.below();
        } while (pos.getY() >= Math.floor(minY) - 1);
        return Double.NaN;
    }

    private BossUtil() {}
}
