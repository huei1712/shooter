package com.mysticarsenal.world;

import com.mysticarsenal.Element;
import com.mysticarsenal.ModBlocks;
import com.mysticarsenal.block.RunePedestalBlock;
import com.mysticarsenal.block.RuneTabletBlock;
import com.mysticarsenal.block.SummonAltarBlock;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.ChestBlock;
import net.minecraft.world.level.block.LanternBlock;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.entity.RandomizableContainerBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceSerializationContext;

/**
 * Den nguyen to khong lo (35 x 35, thap goc cao ~27 block).
 * Ben trong: dai trung tam co te dan + 4 be an ky; tuong bac co buc tranh an ky la dap an.
 * Toa do cuc bo: x,z = 0..34, y = 0 la san. Loi vao o phia nam (z = 34).
 */
public class ShrinePiece extends StructurePiece {
    public static final int SIZE = 35;
    private static final int C = SIZE / 2; // 17
    private static final int WALL_TOP = 15;
    private static final int TOWER_TOP = 26;
    // Me cung phia nam sanh: 7 x 5 o, moi o 3x3, tuong 1 block
    private static final int MAZE_W = 7, MAZE_H = 5;
    private static final int MAZE_Z0 = SIZE + 1;            // hang tuong dau tien (z = 36)
    private static final int MAZE_END = MAZE_Z0 + MAZE_H * 4; // hang tuong cuoi (z = 56)
    private static final int MAZE_X0 = 3;                   // cot tuong dau tien
    private static final int MAZE_CEIL = 6;

    private final Element element;
    private final int seed;
    private final BlockPos origin;
    private final Palette pal;

    private record Palette(BlockState wall, BlockState wallAlt, BlockState floor, BlockState accent, BlockState trim,
                           BlockState pillar, BlockState roof, BlockState light, BlockState fill, BlockState window,
                           BlockState deco, BlockState frame, BlockState lantern, ResourceLocation loot) {
    }

    private static Palette palette(Element e) {
        BlockState lantern = Blocks.LANTERN.defaultBlockState().setValue(LanternBlock.HANGING, true);
        BlockState soulLantern = Blocks.SOUL_LANTERN.defaultBlockState().setValue(LanternBlock.HANGING, true);
        return switch (e) {
            case FIRE -> new Palette(Blocks.POLISHED_BLACKSTONE_BRICKS.defaultBlockState(), Blocks.CRACKED_POLISHED_BLACKSTONE_BRICKS.defaultBlockState(),
                    Blocks.POLISHED_BLACKSTONE.defaultBlockState(), Blocks.GILDED_BLACKSTONE.defaultBlockState(), Blocks.NETHER_BRICKS.defaultBlockState(),
                    Blocks.POLISHED_BASALT.defaultBlockState(), Blocks.RED_NETHER_BRICKS.defaultBlockState(), Blocks.SHROOMLIGHT.defaultBlockState(),
                    Blocks.BLACKSTONE.defaultBlockState(), Blocks.IRON_BARS.defaultBlockState(), Blocks.LAVA_CAULDRON.defaultBlockState(),
                    Blocks.CHISELED_POLISHED_BLACKSTONE.defaultBlockState(), lantern, new ResourceLocation("minecraft", "chests/bastion_treasure"));
            case FROST -> new Palette(Blocks.PACKED_ICE.defaultBlockState(), Blocks.BLUE_ICE.defaultBlockState(),
                    Blocks.POLISHED_DIORITE.defaultBlockState(), Blocks.PRISMARINE_BRICKS.defaultBlockState(), Blocks.DARK_PRISMARINE.defaultBlockState(),
                    Blocks.QUARTZ_PILLAR.defaultBlockState(), Blocks.PACKED_ICE.defaultBlockState(), Blocks.SEA_LANTERN.defaultBlockState(),
                    Blocks.SNOW_BLOCK.defaultBlockState(), Blocks.LIGHT_BLUE_STAINED_GLASS.defaultBlockState(), Blocks.SOUL_CAMPFIRE.defaultBlockState(),
                    Blocks.CHISELED_QUARTZ_BLOCK.defaultBlockState(), soulLantern, new ResourceLocation("minecraft", "chests/igloo_chest"));
            case NATURE -> new Palette(Blocks.MOSSY_STONE_BRICKS.defaultBlockState(), Blocks.MOSSY_COBBLESTONE.defaultBlockState(),
                    Blocks.MOSS_BLOCK.defaultBlockState(), Blocks.MOSSY_STONE_BRICKS.defaultBlockState(), Blocks.STRIPPED_DARK_OAK_WOOD.defaultBlockState(),
                    Blocks.DARK_OAK_LOG.defaultBlockState(), Blocks.OAK_LEAVES.defaultBlockState().setValue(LeavesBlock.PERSISTENT, true),
                    Blocks.OCHRE_FROGLIGHT.defaultBlockState(), Blocks.DIRT.defaultBlockState(), Blocks.IRON_BARS.defaultBlockState(),
                    Blocks.FLOWERING_AZALEA.defaultBlockState(), Blocks.CHISELED_STONE_BRICKS.defaultBlockState(), lantern,
                    new ResourceLocation("minecraft", "chests/jungle_temple"));
        };
    }

    public ShrinePiece(Element element, BlockPos origin, int seed) {
        super(ModStructures.SHRINE_PIECE.get(), 0, new BoundingBox(origin.getX() - 12, origin.getY() - 24, origin.getZ() - 12,
                origin.getX() + SIZE + 12, origin.getY() + TOWER_TOP + 4, origin.getZ() + MAZE_END + 14));
        this.element = element;
        this.seed = seed;
        this.origin = origin;
        this.pal = palette(element);
    }

    public ShrinePiece(CompoundTag tag) {
        super(ModStructures.SHRINE_PIECE.get(), tag);
        this.element = Element.byName(tag.getString("Element"));
        this.seed = tag.getInt("Seed");
        this.origin = new BlockPos(tag.getInt("OX"), tag.getInt("OY"), tag.getInt("OZ"));
        this.pal = palette(element);
    }

    @Override
    protected void addAdditionalSaveData(StructurePieceSerializationContext ctx, CompoundTag tag) {
        tag.putString("Element", element.getSerializedName());
        tag.putInt("Seed", seed);
        tag.putInt("OX", origin.getX());
        tag.putInt("OY", origin.getY());
        tag.putInt("OZ", origin.getZ());
    }

    // ------------------------------------------------------------------ tien ich
    private BlockPos at(int x, int y, int z) {
        return origin.offset(x, y, z);
    }

    private void set(WorldGenLevel level, BoundingBox bb, int x, int y, int z, BlockState state) {
        BlockPos p = at(x, y, z);
        if (bb.isInside(p)) level.setBlock(p, state, 2);
    }

    private int hash(int x, int y, int z) {
        int h = x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ seed * 2654435;
        return (h ^ (h >>> 13)) & 0x7fffffff;
    }

    private BlockState wallAt(int x, int y, int z) {
        return hash(x, y, z) % 6 == 0 ? pal.wallAlt : pal.wall;
    }

    private static boolean isSoft(BlockState s) {
        return s.isAir() || s.canBeReplaced() || !s.getFluidState().isEmpty() || s.is(Blocks.SNOW);
    }

    // ------------------------------------------------------------------ dung den
    @Override
    public void postProcess(WorldGenLevel level, StructureManager mgr, ChunkGenerator gen, RandomSource random,
                            BoundingBox bb, ChunkPos chunkPos, BlockPos pivot) {
        clearAndFound(level, bb);
        floor(level, bb);
        walls(level, bb);
        towers(level, bb);
        roof(level, bb);
        interior(level, bb, random);
        mural(level, bb);
        puzzle(level, bb);
        maze(level, bb, random);
        outside(level, bb);
    }

    private void clearAndFound(WorldGenLevel level, BoundingBox bb) {
        for (int x = -4; x <= SIZE + 3; x++) {
            for (int z = -4; z <= MAZE_END + 3; z++) {
                int top = z > SIZE + 3 ? MAZE_CEIL + 4 : TOWER_TOP + 3;
                for (int y = 1; y <= top; y++) set(level, bb, x, y, z, Blocks.AIR.defaultBlockState());
            }
        }
        // Loi di vao me cung (phia nam)
        for (int x = C - 4; x <= C + 4; x++) {
            for (int z = MAZE_END; z <= MAZE_END + 11; z++) {
                for (int y = 1; y <= 8; y++) set(level, bb, x, y, z, Blocks.AIR.defaultBlockState());
            }
        }
        // San nen + mong do xuong toi mat dat
        for (int x = -2; x <= SIZE + 1; x++) {
            for (int z = -2; z <= MAZE_END + 1; z++) foundationColumn(level, bb, x, z, pal.floor);
        }
        for (int x = C - 3; x <= C + 3; x++) {
            for (int z = MAZE_END + 2; z <= MAZE_END + 10; z++) foundationColumn(level, bb, x, z, (x == C - 3 || x == C + 3) ? pal.trim : pal.accent);
        }
    }

    private void foundationColumn(WorldGenLevel level, BoundingBox bb, int x, int z, BlockState top) {
        set(level, bb, x, 0, z, top);
        for (int y = -1; y >= -22; y--) {
            BlockPos p = at(x, y, z);
            if (!bb.isInside(p)) return;
            if (!isSoft(level.getBlockState(p))) return;
            level.setBlock(p, pal.fill, 2);
        }
    }

    private void floor(WorldGenLevel level, BoundingBox bb) {
        for (int x = 1; x < SIZE - 1; x++) {
            for (int z = 1; z < SIZE - 1; z++) {
                int d = Math.max(Math.abs(x - C), Math.abs(z - C));
                set(level, bb, x, 0, z, d % 4 == 0 ? pal.accent : pal.floor);
            }
        }
        // Dai trung tam 11 x 11, cao 1 block
        for (int x = C - 5; x <= C + 5; x++) {
            for (int z = C - 5; z <= C + 5; z++) {
                boolean edge = Math.abs(x - C) == 5 || Math.abs(z - C) == 5;
                set(level, bb, x, 1, z, edge ? pal.trim : (((x + z) & 1) == 0 ? pal.accent : pal.floor));
            }
        }
    }

    private void walls(WorldGenLevel level, BoundingBox bb) {
        for (int x = 0; x < SIZE; x++) {
            for (int z = 0; z < SIZE; z++) {
                if (x != 0 && z != 0 && x != SIZE - 1 && z != SIZE - 1) continue;
                for (int y = 1; y <= WALL_TOP; y++) {
                    BlockState s = (y == 1 || y == WALL_TOP || y == 8) ? pal.trim : wallAt(x, y, z);
                    int along = (x == 0 || x == SIZE - 1) ? z : x;
                    boolean nearMural = z == 0 && Math.abs(x - C) <= 4;
                    if (y >= 10 && y <= 12 && along % 6 == 3 && along > 6 && along < SIZE - 7 && !nearMural) s = pal.window;
                    set(level, bb, x, y, z, s);
                }
            }
        }
        // Cong vao sanh: bi phong an, chi mo khi kich hoat du 3 an trong me cung
        for (int x = C - 2; x <= C + 2; x++) {
            for (int y = 1; y <= 7; y++) set(level, bb, x, y, SIZE - 1, ModBlocks.SEAL_GATE.get().defaultBlockState());
        }
        for (int y = 1; y <= 9; y++) {
            set(level, bb, C - 3, y, SIZE - 1, pal.frame);
            set(level, bb, C + 3, y, SIZE - 1, pal.frame);
            set(level, bb, C - 3, y, SIZE, pal.pillar);
            set(level, bb, C + 3, y, SIZE, pal.pillar);
        }
        for (int x = C - 3; x <= C + 3; x++) {
            set(level, bb, x, 8, SIZE - 1, pal.frame);
            set(level, bb, x, 9, SIZE - 1, pal.trim);
        }
        set(level, bb, C - 3, 10, SIZE, pal.light);
        set(level, bb, C + 3, 10, SIZE, pal.light);
    }

    private void towers(WorldGenLevel level, BoundingBox bb) {
        int[][] corners = {{-1, -1}, {SIZE - 6, -1}, {-1, SIZE - 6}, {SIZE - 6, SIZE - 6}};
        for (int[] c : corners) {
            for (int x = c[0]; x < c[0] + 7; x++) {
                for (int z = c[1]; z < c[1] + 7; z++) {
                    boolean edge = x == c[0] || z == c[1] || x == c[0] + 6 || z == c[1] + 6;
                    for (int y = 1; y <= TOWER_TOP; y++) {
                        if (edge) {
                            BlockState s = (y % 8 == 0) ? pal.trim : wallAt(x, y, z);
                            if (y >= 18 && y <= 21 && (x == c[0] + 3 || z == c[1] + 3)) s = pal.window;
                            set(level, bb, x, y, z, s);
                        } else if (y == WALL_TOP + 1 || y == TOWER_TOP) {
                            set(level, bb, x, y, z, pal.trim);
                        }
                    }
                    if (edge && ((x + z) & 1) == 0) set(level, bb, x, TOWER_TOP + 1, z, pal.trim);
                }
            }
            set(level, bb, c[0] + 3, TOWER_TOP + 1, c[1] + 3, pal.light);
        }
    }

    private void roof(WorldGenLevel level, BoundingBox bb) {
        for (int x = 0; x < SIZE; x++) {
            for (int z = 0; z < SIZE; z++) set(level, bb, x, WALL_TOP + 1, z, pal.trim);
        }
        // Mai kim tu thap bac thang
        for (int k = 1; k <= 8; k++) {
            int lo = k * 2, hi = SIZE - 1 - k * 2;
            if (lo > hi) break;
            for (int x = lo; x <= hi; x++) {
                for (int z = lo; z <= hi; z++) {
                    boolean ring = x <= lo + 1 || z <= lo + 1 || x >= hi - 1 || z >= hi - 1;
                    if (ring || k == 8) set(level, bb, x, WALL_TOP + 1 + k, z, pal.roof);
                }
            }
        }
        set(level, bb, C, WALL_TOP + 10, C, pal.light);
        set(level, bb, C, WALL_TOP + 11, C, pal.frame);
    }

    private void interior(WorldGenLevel level, BoundingBox bb, RandomSource random) {
        // 4 cot lon 3 x 3 co den o moi mat
        int[] spots = {9, SIZE - 10};
        for (int px : spots) {
            for (int pz : spots) {
                for (int x = px - 1; x <= px + 1; x++) {
                    for (int z = pz - 1; z <= pz + 1; z++) {
                        for (int y = 1; y <= WALL_TOP; y++) {
                            boolean faceCenter = (x == px || z == pz) && !(x == px && z == pz);
                            set(level, bb, x, y, z, (y == 10 && faceCenter) ? pal.light : (y == 1 || y == WALL_TOP ? pal.trim : pal.pillar));
                        }
                    }
                }
            }
        }
        // Den treo tu tran
        for (int lx = C - 8; lx <= C + 8; lx += 8) {
            for (int lz = C - 8; lz <= C + 8; lz += 8) {
                if ((lx == C) == (lz == C)) continue; // bo tam va 4 goc (cot)
                for (int y = 12; y <= 14; y++) set(level, bb, lx, y, lz, Blocks.CHAIN.defaultBlockState());
                set(level, bb, lx, 11, lz, pal.lantern);
            }
        }
        // Lo lua / trang tri quanh dai
        for (int dx = -6; dx <= 6; dx += 12) {
            for (int dz = -6; dz <= 6; dz += 12) {
                set(level, bb, C + dx, 1, C + dz, pal.trim);
                set(level, bb, C + dx, 2, C + dz, pal.deco);
            }
        }
        // Ruong kho bau doc tuong bac
        for (int cx : new int[]{8, SIZE - 9}) {
            BlockPos p = at(cx, 1, 1);
            if (bb.isInside(p)) {
                level.setBlock(p, Blocks.CHEST.defaultBlockState().setValue(ChestBlock.FACING, Direction.SOUTH), 2);
                RandomizableContainerBlockEntity.setLootTable(level, random, p, pal.loot);
            }
        }
        if (element == Element.NATURE) {
            for (int x = 1; x < SIZE - 1; x++) {
                for (int z = 1; z < SIZE - 1; z++) {
                    int d = Math.max(Math.abs(x - C), Math.abs(z - C));
                    if (d > 6 && hash(x, 1, z) % 9 == 0 && level.getBlockState(at(x, 1, z)).isAir()
                            && bb.isInside(at(x, 1, z))) {
                        set(level, bb, x, 1, z, hash(x, 2, z) % 3 == 0 ? Blocks.AZALEA.defaultBlockState() : Blocks.MOSS_CARPET.defaultBlockState());
                    }
                }
            }
        }
    }

    /** Tranh an ky tren tuong bac (nhin tu trong): tren = be phia Bac, phai = Dong, duoi = Nam, trai = Tay. */
    private void mural(WorldGenLevel level, BoundingBox bb) {
        int my = 8;
        for (int x = C - 3; x <= C + 3; x++) {
            for (int y = my - 3; y <= my + 3; y++) set(level, bb, x, y, 0, pal.frame);
        }
        BlockState tablet = ModBlocks.RUNE_TABLET.get().defaultBlockState();
        set(level, bb, C, my, 0, pal.light);
        set(level, bb, C, my + 2, 0, tablet.setValue(RuneTabletBlock.SYMBOL, target(0)));
        set(level, bb, C + 2, my, 0, tablet.setValue(RuneTabletBlock.SYMBOL, target(1)));
        set(level, bb, C, my - 2, 0, tablet.setValue(RuneTabletBlock.SYMBOL, target(2)));
        set(level, bb, C - 2, my, 0, tablet.setValue(RuneTabletBlock.SYMBOL, target(3)));
    }

    /** Dap an cua be i (0 = Bac, 1 = Dong, 2 = Nam, 3 = Tay). */
    private int target(int i) {
        return (seed >> (i * 2)) & 3;
    }

    private void puzzle(WorldGenLevel level, BoundingBox bb) {
        set(level, bb, C, 2, C, ModBlocks.SUMMON_ALTAR.get().defaultBlockState().setValue(SummonAltarBlock.ELEMENT, element));
        int[][] dirs = {{0, -4}, {4, 0}, {0, 4}, {-4, 0}};
        for (int i = 0; i < 4; i++) {
            int t = target(i);
            int start = (t + 1 + ((seed >> (8 + i * 2)) % 3)) % 4; // luon sai luc dau
            set(level, bb, C + dirs[i][0], 2, C + dirs[i][1], ModBlocks.RUNE_PEDESTAL.get().defaultBlockState()
                    .setValue(RunePedestalBlock.SYMBOL, start).setValue(RunePedestalBlock.TARGET, t));
        }
    }

    private void outside(WorldGenLevel level, BoundingBox bb) {
        if (element == Element.FROST) {
            // Cot bang nhon quanh den
            for (int i = 0; i < 10; i++) {
                int h = hash(i, 7, 3);
                double a = (h % 360) * Math.PI / 180;
                int r = SIZE / 2 + 6 + (h >> 9) % 4;
                int x = C + (int) Math.round(Math.cos(a) * r), z = C + (int) Math.round(Math.sin(a) * r);
                if (z > SIZE - 4) continue; // khong de len me cung
                BlockPos top = at(x, 0, z);
                if (!bb.isInside(top)) continue;
                int ground = level.getHeight(Heightmap.Types.WORLD_SURFACE_WG, top.getX(), top.getZ()) - origin.getY();
                int height = 6 + (h >> 4) % 9;
                for (int y = ground; y < ground + height; y++) {
                    int w = y < ground + height / 3 ? 1 : 0;
                    for (int dx = -w; dx <= w; dx++) for (int dz = -w; dz <= w; dz++)
                        if (dx == 0 || dz == 0) set(level, bb, x + dx, y, z + dz, Blocks.PACKED_ICE.defaultBlockState());
                }
            }
        }
    }

    // ------------------------------------------------------------------ me cung
    private int cellX(int i) {
        return MAZE_X0 + 1 + i * 4;
    }

    private int cellZ(int j) {
        return MAZE_Z0 + 1 + j * 4;
    }

    /** Me cung sinh theo seed: [0] = mo sang phai (i+1), [1] = mo xuong duoi (j+1). */
    private boolean[][][] layout() {
        java.util.Random rnd = new java.util.Random(seed * 31L + 7);
        boolean[][][] open = new boolean[MAZE_W][MAZE_H][2];
        boolean[][] seen = new boolean[MAZE_W][MAZE_H];
        java.util.ArrayDeque<int[]> stack = new java.util.ArrayDeque<>();
        stack.push(new int[]{MAZE_W / 2, MAZE_H - 1});
        seen[MAZE_W / 2][MAZE_H - 1] = true;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!stack.isEmpty()) {
            int[] c = stack.peek();
            java.util.List<int[]> next = new java.util.ArrayList<>();
            for (int[] d : dirs) {
                int ni = c[0] + d[0], nj = c[1] + d[1];
                if (ni >= 0 && nj >= 0 && ni < MAZE_W && nj < MAZE_H && !seen[ni][nj]) next.add(new int[]{ni, nj, d[0], d[1]});
            }
            if (next.isEmpty()) {
                stack.pop();
                continue;
            }
            int[] n = next.get(rnd.nextInt(next.size()));
            if (n[2] == 1) open[c[0]][c[1]][0] = true;
            if (n[2] == -1) open[n[0]][n[1]][0] = true;
            if (n[3] == 1) open[c[0]][c[1]][1] = true;
            if (n[3] == -1) open[n[0]][n[1]][1] = true;
            seen[n[0]][n[1]] = true;
            stack.push(new int[]{n[0], n[1]});
        }
        return open;
    }

    private int degree(boolean[][][] open, int i, int j) {
        int d = 0;
        if (open[i][j][0]) d++;
        if (open[i][j][1]) d++;
        if (i > 0 && open[i - 1][j][0]) d++;
        if (j > 0 && open[i][j - 1][1]) d++;
        if (i == MAZE_W / 2 && (j == 0 || j == MAZE_H - 1)) d++; // loi vao / loi ra
        return d;
    }

    private void maze(WorldGenLevel level, BoundingBox bb, RandomSource random) {
        boolean[][][] open = layout();
        // Khoi dac + tran
        for (int x = 0; x < SIZE; x++) {
            for (int z = SIZE; z <= MAZE_END; z++) {
                for (int y = 1; y < MAZE_CEIL; y++) set(level, bb, x, y, z, (y == 1 || y == MAZE_CEIL - 1) ? pal.trim : wallAt(x, y, z));
                set(level, bb, x, MAZE_CEIL, z, pal.roof);
                if (x == 0 || x == SIZE - 1 || z == MAZE_END) set(level, bb, x, MAZE_CEIL + 1, z, ((x + z) & 1) == 0 ? pal.trim : Blocks.AIR.defaultBlockState());
            }
        }
        BlockState air = Blocks.AIR.defaultBlockState();
        for (int i = 0; i < MAZE_W; i++) {
            for (int j = 0; j < MAZE_H; j++) {
                int x0 = cellX(i), z0 = cellZ(j);
                for (int x = x0; x < x0 + 3; x++) for (int z = z0; z < z0 + 3; z++) for (int y = 1; y < MAZE_CEIL; y++) set(level, bb, x, y, z, air);
                if (open[i][j][0]) for (int z = z0; z < z0 + 3; z++) for (int y = 1; y <= 4; y++) set(level, bb, x0 + 3, y, z, air);
                if (open[i][j][1]) for (int x = x0; x < x0 + 3; x++) for (int y = 1; y <= 4; y++) set(level, bb, x, y, z0 + 3, air);
            }
        }
        int mid = cellX(MAZE_W / 2);
        for (int x = mid; x < mid + 3; x++) {
            for (int y = 1; y <= 4; y++) {
                set(level, bb, x, y, MAZE_END, air);      // loi vao me cung
                set(level, bb, x, y, MAZE_Z0, air);       // loi ra -> hanh lang
                set(level, bb, x, y, SIZE, air);          // hanh lang toi cong phong an
            }
        }
        for (int y = 1; y <= 6; y++) {
            set(level, bb, mid - 1, y, MAZE_END + 1, pal.pillar);
            set(level, bb, mid + 3, y, MAZE_END + 1, pal.pillar);
        }
        set(level, bb, mid - 1, 7, MAZE_END + 1, pal.light);
        set(level, bb, mid + 3, 7, MAZE_END + 1, pal.light);

        // Chon o: o cut xa nhat dat an phong an; o cut khac dat ruong / lo quai
        java.util.Random rnd = new java.util.Random(seed * 17L + 3);
        java.util.List<int[]> deadEnds = new java.util.ArrayList<>();
        java.util.List<int[]> cells = new java.util.ArrayList<>();
        for (int i = 0; i < MAZE_W; i++) {
            for (int j = 0; j < MAZE_H; j++) {
                boolean special = i == MAZE_W / 2 && (j == 0 || j == MAZE_H - 1);
                if (special) continue;
                cells.add(new int[]{i, j});
                if (degree(open, i, j) == 1) deadEnds.add(new int[]{i, j});
            }
        }
        // Khoang cach tu loi vao (BFS) de dat an o cho kho tim
        int[][] dist = new int[MAZE_W][MAZE_H];
        for (int[] row : dist) java.util.Arrays.fill(row, -1);
        java.util.ArrayDeque<int[]> q = new java.util.ArrayDeque<>();
        q.add(new int[]{MAZE_W / 2, MAZE_H - 1});
        dist[MAZE_W / 2][MAZE_H - 1] = 0;
        while (!q.isEmpty()) {
            int[] c = q.poll();
            int i = c[0], j = c[1];
            int[][] nb = {{i + 1, j, open[i][j][0] ? 1 : 0}, {i - 1, j, i > 0 && open[i - 1][j][0] ? 1 : 0},
                    {i, j + 1, open[i][j][1] ? 1 : 0}, {i, j - 1, j > 0 && open[i][j - 1][1] ? 1 : 0}};
            for (int[] n : nb) {
                if (n[2] == 1 && dist[n[0]][n[1]] < 0) {
                    dist[n[0]][n[1]] = dist[i][j] + 1;
                    q.add(new int[]{n[0], n[1]});
                }
            }
        }
        deadEnds.sort((a, b) -> dist[b[0]][b[1]] - dist[a[0]][a[1]]);
        java.util.List<int[]> runes = new java.util.ArrayList<>();
        for (int[] d : deadEnds) {
            if (runes.size() >= 3) break;
            boolean near = runes.stream().anyMatch(r -> Math.abs(r[0] - d[0]) + Math.abs(r[1] - d[1]) < 3);
            if (!near) runes.add(d);
        }
        cells.sort((a, b) -> dist[b[0]][b[1]] - dist[a[0]][a[1]]);
        for (int[] c : cells) {
            if (runes.size() >= 3) break;
            if (runes.stream().noneMatch(r -> r[0] == c[0] && r[1] == c[1])) runes.add(c);
        }
        java.util.Set<Long> used = new java.util.HashSet<>();
        for (int[] r : runes) {
            used.add(key(r));
            set(level, bb, cellX(r[0]) + 1, 1, cellZ(r[1]) + 1, ModBlocks.SEAL_RUNE.get().defaultBlockState());
            set(level, bb, cellX(r[0]) + 1, 5, cellZ(r[1]) + 1, pal.light);
        }
        int chests = 0, spawners = 0;
        for (int[] d : deadEnds) {
            if (used.contains(key(d))) continue;
            int x = cellX(d[0]) + 1, z = cellZ(d[1]) + 1;
            if (chests < 2) {
                BlockPos p = at(x, 1, z);
                if (bb.isInside(p)) {
                    level.setBlock(p, Blocks.CHEST.defaultBlockState(), 2);
                    RandomizableContainerBlockEntity.setLootTable(level, random, p, pal.loot);
                }
                chests++;
            } else if (spawners < 2) {
                BlockPos p = at(x, 1, z);
                if (bb.isInside(p)) {
                    level.setBlock(p, Blocks.SPAWNER.defaultBlockState(), 2);
                    if (level.getBlockEntity(p) instanceof net.minecraft.world.level.block.entity.SpawnerBlockEntity sp) {
                        sp.setEntityId(spawnerMob(), random);
                    }
                }
                spawners++;
            } else continue;
            used.add(key(d));
        }
        java.util.Collections.shuffle(cells, rnd);
        int guards = 0, turrets = 0, floors = 0, lamps = 0;
        for (int[] c : cells) {
            int x0 = cellX(c[0]), z0 = cellZ(c[1]);
            boolean free = !used.contains(key(c));
            if (lamps < 12 && rnd.nextInt(3) == 0) {
                set(level, bb, x0 + 1, 5, z0 + 1, pal.lantern);
                lamps++;
            }
            if (free && guards < 7 && rnd.nextInt(2) == 0) {
                guard(level, bb, x0 + 1, z0 + 1, guards);
                guards++;
            }
            if (turrets < 6 && rnd.nextInt(2) == 0) {
                // dat bay vao mot buc tuong kin cua o, quay vao trong o
                int i = c[0], j = c[1];
                if (!open[i][j][0]) turret(level, bb, x0 + 3, z0 + 1, Direction.WEST);
                else if (!open[i][j][1]) turret(level, bb, x0 + 1, z0 + 3, Direction.NORTH);
                else if (i > 0 && !open[i - 1][j][0]) turret(level, bb, x0 - 1, z0 + 1, Direction.EAST);
                else continue;
                turrets++;
            } else if (free && floors < 5 && rnd.nextInt(3) == 0) {
                floorTrap(level, bb, x0, z0);
                floors++;
            }
        }
    }

    private long key(int[] c) {
        return c[0] * 100L + c[1];
    }

    private net.minecraft.world.entity.EntityType<?> spawnerMob() {
        return switch (element) {
            case FIRE -> net.minecraft.world.entity.EntityType.BLAZE;
            case FROST -> net.minecraft.world.entity.EntityType.STRAY;
            case NATURE -> net.minecraft.world.entity.EntityType.CAVE_SPIDER;
        };
    }

    private void turret(WorldGenLevel level, BoundingBox bb, int x, int z, Direction facing) {
        set(level, bb, x, 2, z, ModBlocks.TRAP_TURRET.get().defaultBlockState()
                .setValue(com.mysticarsenal.block.TrapTurretBlock.FACING, facing)
                .setValue(com.mysticarsenal.block.TrapTurretBlock.ELEMENT, element));
    }

    private void floorTrap(WorldGenLevel level, BoundingBox bb, int x0, int z0) {
        for (int x = x0; x < x0 + 3; x++) {
            for (int z = z0; z < z0 + 3; z++) {
                switch (element) {
                    case FIRE -> set(level, bb, x, 0, z, Blocks.MAGMA_BLOCK.defaultBlockState());
                    case FROST -> set(level, bb, x, 0, z, Blocks.POWDER_SNOW.defaultBlockState());
                    case NATURE -> {
                        if (((x + z) & 1) == 0) set(level, bb, x, 1, z, Blocks.COBWEB.defaultBlockState());
                        else set(level, bb, x, 1, z, Blocks.SWEET_BERRY_BUSH.defaultBlockState()
                                .setValue(net.minecraft.world.level.block.SweetBerryBushBlock.AGE, 3));
                    }
                }
            }
        }
    }

    /** Linh canh theo he, dung san trong me cung va khong bao gio bien mat. */
    private void guard(WorldGenLevel level, BoundingBox bb, int x, int z, int index) {
        BlockPos p = at(x, 1, z);
        if (!bb.isInside(p)) return;
        net.minecraft.world.entity.EntityType<? extends net.minecraft.world.entity.Mob> type = switch (element) {
            case FIRE -> index % 3 == 0 ? net.minecraft.world.entity.EntityType.BLAZE : net.minecraft.world.entity.EntityType.WITHER_SKELETON;
            case FROST -> index % 3 == 0 ? net.minecraft.world.entity.EntityType.DROWNED : net.minecraft.world.entity.EntityType.STRAY;
            case NATURE -> index % 3 == 0 ? net.minecraft.world.entity.EntityType.WITCH
                    : (index % 3 == 1 ? net.minecraft.world.entity.EntityType.SPIDER : net.minecraft.world.entity.EntityType.CAVE_SPIDER);
        };
        net.minecraft.world.entity.Mob mob = type.create(level.getLevel());
        if (mob == null) return;
        mob.moveTo(p.getX() + 0.5, p.getY(), p.getZ() + 0.5, (index * 97) % 360, 0);
        mob.finalizeSpawn(level, level.getCurrentDifficultyAt(p), net.minecraft.world.entity.MobSpawnType.STRUCTURE, null, null);
        mob.setPersistenceRequired();
        level.addFreshEntityWithPassengers(mob);
    }
}
